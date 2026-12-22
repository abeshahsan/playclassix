"use client";

import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, retryRequest } from "@/shared/utils/api-request";
import { GuessTheWordReply } from "@/features/guess-the-word/types";
import { loadGame, replyFromError, sendGuess, startGame } from "./api-client";

export const guessTheWordGameKey = (gameId: string) => ["guess-the-word", "game", gameId] as const;

/** Keep whichever state is newer: a refetch and a guess reply can arrive in either order. */
function newer(current: GuessTheWordReply | undefined, incoming: GuessTheWordReply): GuessTheWordReply {
	return !current || incoming.game.version > current.game.version ? incoming : current;
}

function accept(queryClient: QueryClient, data: GuessTheWordReply) {
	queryClient.setQueryData<GuessTheWordReply>(guessTheWordGameKey(data.game.gameId), (current) => newer(current, data));
}

/** The game lives in the TanStack Query cache; guess replies write into the same entry. */
export function useGuessTheWordGame(gameId: string, enabled: boolean) {
	const queryClient = useQueryClient();
	const key = guessTheWordGameKey(gameId);

	return useQuery({
		queryKey: key,
		queryFn: async ({ signal }) => newer(queryClient.getQueryData(key), await loadGame(gameId, signal)),
		enabled,
		// Only this player changes the game, and every guess reply updates the cache. Refetch only when coming
		// back to an old copy (another tab may have played on); the game that "start" put in the cache is used as is.
		staleTime: 30_000,
		// Not found / someone else's / no session won't fix themselves; only retry server or network trouble.
		retry: retryRequest,
	});
}

/** Starts (or resumes) a game; the reply goes straight into the cache, so the game page shows it without asking again. */
export function useStartGuessTheWord() {
	const queryClient = useQueryClient();
	return useMutation({ mutationFn: startGame, onSuccess: (data) => accept(queryClient, data) });
}

export function useGuessTheWordGuess(gameId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ guess, version }: { guess: string; version: number }) => sendGuess(gameId, guess, version),
		onSuccess: (data) => accept(queryClient, data),
		// A rejected guess may come with the current game (another tab played on): catch up with it.
		onError: (error) => {
			const reply = replyFromError(error);
			if (reply) accept(queryClient, reply);
			// The guess may have counted and only the reply got lost; then this brings the new row.
			else if (error instanceof ApiError && error.retryable) {
				queryClient.invalidateQueries({ queryKey: guessTheWordGameKey(gameId) });
			}
		},
	});
}
