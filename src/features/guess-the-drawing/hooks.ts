"use client";

import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { GuessTheDrawingReply } from "@/features/guess-the-drawing/types";
import { GuessTheDrawingApiError, loadGame, nextRound, sendGuess, skipRound, startGame } from "./api-client";
import { DRAWING_MS, HINT_MS, ROUND_MS } from "./engine/constants";

/** A reply, and when it arrived on this browser's clock: the round's timer counts on from there. */
export interface ReceivedReply extends GuessTheDrawingReply {
	receivedAt: number;
}

export const guessTheDrawingGameKey = (gameId: string) => ["guess-the-drawing", "game", gameId] as const;

const received = (data: GuessTheDrawingReply): ReceivedReply => ({ ...data, receivedAt: Date.now() });

const elapsedAt = (data: ReceivedReply, now: number) =>
	Math.min(ROUND_MS, data.game.round.elapsedMs + Math.max(0, now - data.receivedAt));

/** Below this, two replies disagree on the time only because one took longer to arrive. */
const SAME_CLOCK_MS = 2_000;

/** Each reply is a little late, by a different amount. Without this, the pen would jump back at a slower one. */
function keepPace(current: ReceivedReply, incoming: ReceivedReply): ReceivedReply {
	if (incoming.game.round.index !== current.game.round.index || incoming.game.round.outcome) return incoming;
	const ahead = elapsedAt(current, incoming.receivedAt) - incoming.game.round.elapsedMs;
	return ahead > 0 && ahead < SAME_CLOCK_MS ? { ...incoming, receivedAt: incoming.receivedAt - ahead } : incoming;
}

/**
 * Keep whichever state is newer; replies can arrive in any order. At the same version the later one wins:
 * the sketch and the first letter come with time, not with a change.
 */
function newer(current: ReceivedReply | undefined, incoming: ReceivedReply): ReceivedReply {
	if (!current) return incoming;
	if (incoming.game.version > current.game.version) return keepPace(current, incoming);
	if (incoming.game.version < current.game.version) return current;
	return incoming.game.round.elapsedMs >= current.game.round.elapsedMs ? keepPace(current, incoming) : current;
}

function accept(queryClient: QueryClient, data: GuessTheDrawingReply) {
	queryClient.setQueryData<ReceivedReply>(guessTheDrawingGameKey(data.game.gameId), (current) => newer(current, received(data)));
}

// By default TanStack Query holds requests back while the browser is offline, without a word to the player.
// Sending them anyway makes them fail at once, with a message.
const networkMode = "always";

/** The game lives in the TanStack Query cache; every action's reply writes into the same entry. */
export function useGuessTheDrawingGame(gameId: string, enabled: boolean) {
	const queryClient = useQueryClient();
	const key = guessTheDrawingGameKey(gameId);

	return useQuery({
		queryKey: key,
		queryFn: async ({ signal }) => {
			const data = received(await loadGame(gameId, signal));
			return newer(queryClient.getQueryData<ReceivedReply>(key), data);
		},
		enabled,
		networkMode,
		// Only this player changes the game, and every reply updates the cache. Refetch only when coming back
		// to an old copy (another tab may have played on); the game that "start" put in the cache is used as is.
		staleTime: 30_000,
		// Not found / someone else's / no session won't fix themselves; only retry server or network trouble.
		retry: (count, error) => count < 2 && (!(error instanceof GuessTheDrawingApiError) || error.retryable),
	});
}

/** Starts (or resumes) a game; the reply goes straight into the cache, so the game page shows it without asking again. */
export function useStartGuessTheDrawing() {
	const queryClient = useQueryClient();
	return useMutation({ mutationFn: startGame, networkMode, onSuccess: (data) => accept(queryClient, data) });
}

function useGameAction<T>(gameId: string, action: (params: T) => Promise<GuessTheDrawingReply>) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: action,
		networkMode,
		// One at a time, in order: a second guess can be typed and sent while the first is on its way.
		scope: { id: `guess-the-drawing-${gameId}` },
		onSuccess: (data) => accept(queryClient, data),
		// A rejected action may come with the current game (time ran out, another tab played on): catch up with it.
		onError: (error) => {
			if (error instanceof GuessTheDrawingApiError && error.reply) accept(queryClient, error.reply);
		},
	});
}

export const useGuess = (gameId: string) =>
	useGameAction(gameId, ({ round, guess }: { round: number; guess: string }) => sendGuess(gameId, round, guess));
export const useSkipRound = (gameId: string) => 
	useGameAction(gameId, ({ round, timeUp }: { round: number; timeUp: boolean }) => skipRound(gameId, round, timeUp));
export const useNextRound = (gameId: string) => useGameAction(gameId, (round: number) => nextRound(gameId, round));

const TICK_MS = 200;

/** How long the current round has been going, counting on from the server's number. Stands still once it's over. */
export function useElapsed(data: ReceivedReply): number {
	const [now, setNow] = useState(0);
	const running = !data.game.round.outcome;

	useEffect(() => {
		if (!running) return;
		const timer = setInterval(() => setNow(Date.now()), TICK_MS);
		return () => clearInterval(timer);
	}, [running]);

	return running ? elapsedAt(data, now) : data.game.round.elapsedMs;
}

/** Ask for more of the sketch when the pen is this close to the end of what we have. */
const MORE_SKETCH_MS = 1_200;
const ASK_AGAIN_MS = 1_500;
/** The pen may stand still this long before the player is told why. */
const OVERDUE_MS = 500;

/**
 * Fetches what the server holds back until it's due: the rest of the sketch, then the first letter. Keeps
 * asking until it's there, so a lost connection only delays it. True while something is overdue.
 */
export function useFetchWhenDue(data: ReceivedReply, elapsed: number, refresh: () => void): boolean {
	const { outcome, sketchMs, firstLetter } = data.game.round;
	const sketchDue = sketchMs < DRAWING_MS && elapsed >= sketchMs - MORE_SKETCH_MS;
	const hintDue = !firstLetter && elapsed >= HINT_MS;
	const due = !outcome && elapsed < ROUND_MS && (sketchDue || hintDue);

	useEffect(() => {
		if (!due) return;
		refresh();
		const timer = setInterval(refresh, ASK_AGAIN_MS);
		return () => clearInterval(timer);
	}, [due, sketchMs, refresh]);

	return due && elapsed > (sketchDue ? sketchMs : HINT_MS) + OVERDUE_MS;
}

/** How much of the sketch we have is drawn, 0 to 1, updated on every frame until the pen reaches its end. */
export function useDrawnPart(data: ReceivedReply): number {
	const [now, setNow] = useState(0);
	const reducedMotion = useReducedMotion();
	const whole = reducedMotion || !!data.game.round.outcome;

	useEffect(() => {
		if (whole) return;
		let frame = requestAnimationFrame(function draw() {
			const time = Date.now();
			setNow(time);
			if (elapsedAt(data, time) < data.game.round.sketchMs) frame = requestAnimationFrame(draw);
		});
		return () => cancelAnimationFrame(frame);
	}, [data, whole]);

	return whole ? 1 : Math.min(1, elapsedAt(data, now) / data.game.round.sketchMs);
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function useReducedMotion(): boolean {
	return useSyncExternalStore(
		(onChange) => {
			const query = window.matchMedia(REDUCED_MOTION);
			query.addEventListener("change", onChange);
			return () => query.removeEventListener("change", onChange);
		},
		() => window.matchMedia(REDUCED_MOTION).matches,
		() => false,
	);
}
