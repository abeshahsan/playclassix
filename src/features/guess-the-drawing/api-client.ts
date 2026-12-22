import { ApiError, postToGame } from "@/shared/utils/api-request";
import { GuessTheDrawingReply } from "@/features/guess-the-drawing/types";

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<GuessTheDrawingReply> {
	const { game, stats } = await postToGame<GuessTheDrawingReply>(`guess-the-drawing/${path}`, body, { signal });
	return { game, stats: stats ?? null };
}

/** The server's current game, when it sent one along with the error. */
export function replyFromError(error: Error): GuessTheDrawingReply | undefined {
	const reply = error instanceof ApiError ? (error as ApiError<GuessTheDrawingReply>).reply : undefined;
	return reply?.game ? { game: reply.game, stats: reply.stats ?? null } : undefined;
}

/** A new game, or the player's unfinished one. */
export const startGame = () => post("new-game", {});

export const loadGame = (gameId: string, signal?: AbortSignal) => post("game", { gameId }, signal);

/** `round` is the round the player was looking at, so a late request can't touch the one after it. */
export const sendGuess = (gameId: string, round: number, guess: string) => post("guess", { gameId, round, guess });

/** `timeUp`: the timer asks, not the player. */
export const skipRound = (gameId: string, round: number, timeUp: boolean) => post("skip", { gameId, round, timeUp });

export const nextRound = (gameId: string, round: number) => post("next", { gameId, round });
