import { ApiError, postToGame } from "@/shared/utils/api-request";
import { GuessTheWordReply } from "@/features/guess-the-word/types";

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<GuessTheWordReply> {
	const { game, stats } = await postToGame<GuessTheWordReply>(`guess-the-word/${path}`, body, { signal });
	return { game, stats: stats ?? null };
}

/** The server's current game, when it sent one along with the error. */
export function replyFromError(error: Error): GuessTheWordReply | undefined {
	const reply = error instanceof ApiError ? (error as ApiError<GuessTheWordReply>).reply : undefined;
	return reply?.game ? { game: reply.game, stats: reply.stats ?? null } : undefined;
}

/** A new game, or the player's unfinished one. */
export const startGame = () => post("new-game", {});

export const loadGame = (gameId: string, signal?: AbortSignal) => post("game", { gameId }, signal);

export const sendGuess = (gameId: string, guess: string, version: number) => post("guess", { gameId, guess, version });
