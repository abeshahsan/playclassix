"use client";

import { useEffect, useState } from "react";
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { retryRequest } from "@/shared/utils/api-request";
import { createPusherClient } from "@/shared/utils/pusher-client";
import { MemoryMatchView } from "@/features/memory-match/types";
import {
	MEMORY_MATCH_EVENT_UPDATED,
	MEMORY_MATCH_PUSHER_AUTH_ENDPOINT,
	memoryMatchChannel,
} from "@/features/memory-match/engine/constants";
import { createGame, gameFromError, joinGame, requestRematch, sendMove, setLiveSocketId } from "./api-client";

/** How long a fetched room counts as current; see `useMemoryMatchGame`. */
const ROOM_FRESH_MS = 30_000;

export const memoryMatchGameKey = (gameId: string) => ["memory-match", "game", gameId] as const;

/** Keep whichever state is newer. Pusher events, refetches and move responses can arrive in any order. */
function newer(current: MemoryMatchView | undefined, incoming: MemoryMatchView): MemoryMatchView {
	return !current || incoming.version > current.version ? incoming : current;
}

function acceptGame(queryClient: QueryClient, game: MemoryMatchView) {
	queryClient.setQueryData<MemoryMatchView>(memoryMatchGameKey(game.gameId), (current) => newer(current, game));
}

/**
 * The room state lives in the TanStack Query cache. The query joins the room (or rejoins after a refresh);
 * Pusher events and mutation results write into the same cache entry.
 */
export function useMemoryMatchGame(gameId: string, enabled: boolean) {
	const queryClient = useQueryClient();
	const key = memoryMatchGameKey(gameId);

	const query = useQuery({
		queryKey: key,
		queryFn: async ({ signal }) => newer(queryClient.getQueryData(key), await joinGame(gameId, signal)),
		enabled,
		// Live updates keep the room current, and every (re)subscribe fetches it once. So returning to the tab
		// or reopening the page refetches only if the copy is older than this; it also lets the page use the
		// room that "new game" put in the cache without asking again.
		staleTime: ROOM_FRESH_MS,
		// Not found / full / no session won't fix themselves; only retry server or network trouble.
		retry: retryRequest,
	});

	// Listen only once we are in the room; someone turned away (game full) must not receive its updates.
	const joined = query.data !== undefined;
	const [connectionLost, setConnectionLost] = useState(false);
	// Player ids connected to the room's live channel; null until Pusher has told us.
	const [onlineIds, setOnlineIds] = useState<Set<string> | null>(null);
	// pusher-js couldn't be downloaded. The bundler remembers the failure, so only a reload helps.
	const [liveFailed, setLiveFailed] = useState(false);

	useEffect(() => {
		if (!joined) return;

		// Live updates stop while the socket is down (moves still go through over HTTP).
		// Only report it after the first connection, so the normal start-up "connecting" doesn't flash a warning.
		// The browser's offline event comes at once; Pusher alone notices a dead socket only after its ping
		// times out (~30 s), so both count.
		let socketDown = false;
		const update = () => setConnectionLost(socketDown || !navigator.onLine);
		window.addEventListener("online", update);
		window.addEventListener("offline", update);

		const channelName = memoryMatchChannel(gameId);
		let client: Awaited<ReturnType<typeof createPusherClient>> | null = null;
		let closed = false;

		// pusher-js loads here, after the room is on screen.
		const connect = () => {
			createPusherClient({ authEndpoint: MEMORY_MATCH_PUSHER_AUTH_ENDPOINT }).then(
				(created) => {
					if (closed) return;
					client = created;
					listen(created);
				},
				(error) => {
					if (closed) return;
					console.error("[memory-match] live connection library failed to load", error);
					setLiveFailed(true);
				},
			);
		};

		const listen = (pusher: NonNullable<typeof client>) => {
			let wasConnected = false;
			pusher.connection.bind("state_change", ({ current }: { current: string }) => {
				if (current === "connected") wasConnected = true;
				// The reply to our own request already carries the new state; the server leaves this socket out.
				setLiveSocketId(current === "connected" ? pusher.connection.socket_id : undefined);
				socketDown = current !== "connected" && (wasConnected || current === "unavailable" || current === "failed");
				update();
			});

			const channel = pusher.subscribe(channelName);

			channel.bind(MEMORY_MATCH_EVENT_UPDATED, (data: { game: MemoryMatchView }) => acceptGame(queryClient, data.game));

			// Fires on the first subscribe and again after every reconnect, with everyone connected right now.
			// Events sent before it (between joining and subscribing, or while the socket was down) are lost,
			// so fetch the room once.
			channel.bind("pusher:subscription_succeeded", (members: PresenceMembers) => {
				const ids = new Set<string>();
				members.each((member) => ids.add(member.id));
				setOnlineIds(ids);
				queryClient.invalidateQueries({ queryKey: memoryMatchGameKey(gameId) });
			});
			// Pusher counts a user once however many tabs they have; "removed" means their last tab closed.
			channel.bind("pusher:member_added", (member: PresenceMember) =>
				setOnlineIds((ids) => new Set(ids).add(member.id)),
			);
			channel.bind("pusher:member_removed", (member: PresenceMember) =>
				setOnlineIds((ids) => {
					const next = new Set(ids);
					next.delete(member.id);
					return next;
				}),
			);
			channel.bind("pusher:subscription_error", (error: unknown) =>
				console.error("[memory-match] live channel refused", channelName, error),
			);
		};

		connect();

		return () => {
			closed = true;
			setLiveSocketId(undefined);
			window.removeEventListener("online", update);
			window.removeEventListener("offline", update);
			if (client) {
				client.connection.unbind_all();
				client.unsubscribe(channelName);
				client.disconnect();
			}
			setConnectionLost(false);
			setOnlineIds(null);
			setLiveFailed(false);
		};
	}, [gameId, joined, queryClient]);

	return { query, connectionLost, onlineIds, liveFailed };
}

interface PresenceMember {
	id: string;
}
interface PresenceMembers {
	each(callback: (member: PresenceMember) => void): void;
}

/** How long someone must be gone before they show as offline; a page refresh reconnects within this. */
const OFFLINE_GRACE_MS = 3000;

/**
 * Whether the other player has the game open. `false` only after they've been gone for the grace time;
 * unknown (no presence data yet, or our own connection is down) counts as online, so nothing flashes.
 */
export function useOpponentOffline(onlineIds: Set<string> | null, opponentId: string | undefined, connectionLost: boolean) {
	const absent = !!onlineIds && !!opponentId && !connectionLost && !onlineIds.has(opponentId);
	const [offline, setOffline] = useState(false);

	useEffect(() => {
		if (!absent) return;
		const timer = setTimeout(() => setOffline(true), OFFLINE_GRACE_MS);
		// Back (or unknown again): reset, so the next absence waits the full grace time too.
		return () => {
			clearTimeout(timer);
			setOffline(false);
		};
	}, [absent]);

	return absent && offline;
}

/** The new room goes straight into the cache, so the game page shows it without asking the server again. */
export function useCreateMemoryMatchGame() {
	const queryClient = useQueryClient();
	return useMutation({ mutationFn: createGame, onSuccess: (game) => acceptGame(queryClient, game) });
}

export function useMemoryMatchMove(gameId: string) {
	const queryClient = useQueryClient();
	const key = memoryMatchGameKey(gameId);

	return useMutation({
		mutationFn: ({ cardId, version }: { cardId: number; version: number }) => sendMove(gameId, cardId, version),

		// Turn the card over at once; its picture comes with the reply. The version stays as is, so the
		// server's answer (one version higher) always replaces this guess.
		onMutate: async ({ cardId, version }) => {
			await queryClient.cancelQueries({ queryKey: key });
			const previous = queryClient.getQueryData<MemoryMatchView>(key);
			if (previous?.version === version) {
				const cards = previous.cards.map((card) => (card.id === cardId ? { ...card, isFlipped: true } : card));
				queryClient.setQueryData<MemoryMatchView>(key, { ...previous, cards });
			}
			return { previous };
		},

		onError: (error, _vars, context) => {
			// Undo the guess. Use the server's state if it sent one, else the state before the move.
			// Same version as the guess is allowed to replace it; only a newer state (e.g. from Pusher) wins.
			const fallback = gameFromError(error) ?? context?.previous;
			if (fallback) {
				queryClient.setQueryData<MemoryMatchView>(key, (current) =>
					current && current.version > fallback.version ? current : fallback,
				);
			}
			queryClient.invalidateQueries({ queryKey: key });
		},

		onSuccess: (game) => acceptGame(queryClient, game),
	});
}

export function useMemoryMatchRematch(gameId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (round: number) => requestRematch(gameId, round),
		onSuccess: (game) => acceptGame(queryClient, game),
		onError: (error) => {
			const game = gameFromError(error);
			if (game) acceptGame(queryClient, game);
			// The rematch may have started and only the reply got lost; then this brings the new round.
			queryClient.invalidateQueries({ queryKey: memoryMatchGameKey(gameId) });
		},
	});
}

/** How long two cards that don't match stay open. */
const MISMATCH_MS = 1000;
/** How long the board stays in view after the last pair, before the result covers it. */
const LAST_PAIR_MS = 800;

/**
 * True while the outcome of a turn is still being shown: two cards that don't match, or the last pair.
 * Only for turns that arrive while watching, not for one that was over when the page opened.
 */
export function useShowingPair(game: MemoryMatchView | undefined): boolean {
	const [shownVersion, setShownVersion] = useState<number | null>(null);
	if (game && shownVersion === null) setShownVersion(game.version);

	const version = game?.version ?? 0;
	const pair = game?.lastPair;
	const duration =
		!pair ? 0
		: !pair.matched ? MISMATCH_MS
		: game.status === "completed" ? LAST_PAIR_MS
		: 0;
	const showing = duration > 0 && shownVersion !== null && version > shownVersion;

	useEffect(() => {
		if (!showing) return;
		const timer = setTimeout(() => setShownVersion(version), duration);
		return () => clearTimeout(timer);
	}, [showing, version, duration]);

	return showing;
}
