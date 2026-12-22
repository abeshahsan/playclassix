"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createGame } from "./api-client";
import { acceptGame } from "./room-cache";

// Not in hooks.ts: that one brings the chess engine along, which the start page doesn't need.

/** The new room goes straight into the cache, so the game page shows it without asking the server again. */
export function useCreateChessGame() {
	const queryClient = useQueryClient();
	return useMutation({ mutationFn: createGame, onSuccess: (game) => acceptGame(queryClient, game) });
}
