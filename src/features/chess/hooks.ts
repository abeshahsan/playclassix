"use client";

import { useEffect, useState } from "react";
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createPusherClient } from "@/shared/utils/pusher-client";
import { ChessAction, ChessGameRoom, ChessMoveParams, ChessUpdate } from "@/features/chess/types";
import { chessEngine } from "@/features/chess/engine";
import {
	CHESS_EVENT_UPDATED,
	CHESS_PUSHER_AUTH_ENDPOINT,
	chessChannel,
} from "@/features/chess/engine/constants";
import { createGame, joinGame, requestRematch, sendAction, sendMove, setLiveSocketId, ChessApiError } from "./api-client";

/** How long a fetched room counts as current; see `useChessGame`. */
const ROOM_FRESH_MS = 30_000;

export const chessGameKey = (gameId: string) => ["chess", "game", gameId] as const;

/** Keep whichever state is newer. Pusher events, refetches and move responses can arrive in any order. */
function newer(current: ChessGameRoom | undefined, incoming: ChessGameRoom): ChessGameRoom {
	return !current || incoming.version > current.version ? incoming : current;
}

function acceptGame(queryClient: QueryClient, game: ChessGameRoom) {
	queryClient.setQueryData<ChessGameRoom>(chessGameKey(game.gameId), (current) => newer(current, game));
}

/**
 * The room state lives in the TanStack Query cache. The query joins the room (or rejoins after a refresh);
 * Pusher events and mutation results write into the same cache entry.
 */
export function useChessGame(gameId: string, enabled: boolean) {
	const queryClient = useQueryClient();
	const key = chessGameKey(gameId);

	const query = useQuery({
		queryKey: key,
		queryFn: async ({ signal }) => newer(queryClient.getQueryData(key), await joinGame(gameId, signal)),
		enabled,
		// Live updates keep the room current, and every (re)subscribe fetches it once. So returning to the tab
		// or reopening the page refetches only if the copy is older than this; it also lets the page use the
		// room that "new game" put in the cache without asking again.
		staleTime: ROOM_FRESH_MS,
		// Not found / full / no session won't fix themselves; only retry server or network trouble.
		retry: (count, error) => count < 2 && (!(error instanceof ChessApiError) || error.retryable),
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

		const channelName = chessChannel(gameId);
		let client: Awaited<ReturnType<typeof createPusherClient>> | null = null;
		let closed = false;

		// pusher-js loads here, after the room is on screen.
		const connect = () => {
			createPusherClient({ authEndpoint: CHESS_PUSHER_AUTH_ENDPOINT }).then(
				(created) => {
					if (closed) return;
					client = created;
					listen(created);
				},
				(error) => {
					if (closed) return;
					console.error("[chess] live connection library failed to load", error);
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

			channel.bind(CHESS_EVENT_UPDATED, (data: ChessUpdate) => {
				if ("game" in data) acceptGame(queryClient, data.game);
				// Too big for a live message: fetch it instead.
				else queryClient.invalidateQueries({ queryKey: chessGameKey(gameId) });
			});

			// Fires on the first subscribe and again after every reconnect, with everyone connected right now.
			// Events sent before it (between joining and subscribing, or while the socket was down) are lost,
			// so fetch the room once.
			channel.bind("pusher:subscription_succeeded", (members: PresenceMembers) => {
				const ids = new Set<string>();
				members.each((member) => ids.add(member.id));
				setOnlineIds(ids);
				queryClient.invalidateQueries({ queryKey: chessGameKey(gameId) });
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
				console.error("[chess] live channel refused", channelName, error),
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
export function useCreateChessGame() {
	const queryClient = useQueryClient();
	return useMutation({ mutationFn: createGame, onSuccess: (game) => acceptGame(queryClient, game) });
}

export function useChessMove(gameId: string, playerId: string | undefined) {
	const queryClient = useQueryClient();
	const key = chessGameKey(gameId);

	return useMutation({
		mutationFn: (move: ChessMoveParams) => sendMove(gameId, move),

		// Show the move at once. The same engine runs here; the version stays as is so the
		// server's answer (one version higher) always replaces this guess.
		onMutate: async (move) => {
			await queryClient.cancelQueries({ queryKey: key });
			const previous = queryClient.getQueryData<ChessGameRoom>(key);
			if (previous && playerId) {
				const result = chessEngine.processMove(previous, move, playerId);
				if (result.success) queryClient.setQueryData(key, { ...result.game, version: previous.version });
			}
			return { previous };
		},

		onError: (error, _vars, context) => {
			// Undo the guess. Use the server's state if it sent one, else the state before the move.
			// Same version as the guess is allowed to replace it; only a newer state (e.g. from Pusher) wins.
			const fallback = error instanceof ChessApiError && error.game ? error.game : context?.previous;
			if (fallback) {
				queryClient.setQueryData<ChessGameRoom>(key, (current) =>
					current && current.version > fallback.version ? current : fallback,
				);
			}
			queryClient.invalidateQueries({ queryKey: key });
		},

		onSuccess: (game) => acceptGame(queryClient, game),
	});
}

/** Resign, and offer, accept, decline or claim a draw. */
export function useChessAction(gameId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		// `version` is only for the page: it shows an error while the room is still the one it was about.
		mutationFn: ({ action, round }: { action: ChessAction; round: number; version: number }) =>
			sendAction(gameId, action, round),
		onSuccess: (game) => acceptGame(queryClient, game),
		onError: (error) => {
			if (error instanceof ChessApiError && error.game) acceptGame(queryClient, error.game);
		},
	});
}

export function useChessRematch(gameId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (round: number) => requestRematch(gameId, round),
		onSuccess: (game) => acceptGame(queryClient, game),
		onError: (error) => {
			if (error instanceof ChessApiError && error.game) acceptGame(queryClient, error.game);
		},
	});
}
