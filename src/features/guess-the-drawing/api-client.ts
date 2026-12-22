import { GuessTheDrawingReply } from "@/features/guess-the-drawing/types";

/**
 * Error from our API, with a message fit to show the player. `status` is the HTTP status, or 0 when the
 * request never reached the server. `reply` is the server's current game when it sent one.
 */
export class GuessTheDrawingApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly reply?: GuessTheDrawingReply,
	) {
		super(message);
	}

	/** Worth trying again: no connection, or trouble on the server. */
	get retryable() {
		return this.status === 0 || this.status >= 500;
	}
}

const NO_CONNECTION = "Can't reach the server. Check your connection and try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Try again in a moment.";

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<GuessTheDrawingReply> {
	let response: Response;
	try {
		response = await fetch(`/api/games/guess-the-drawing/${path}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
			signal,
		});
	} catch (error) {
		// A cancelled request is not a connection problem; let the caller see the abort.
		if (signal?.aborted) throw error;
		throw new GuessTheDrawingApiError(NO_CONNECTION, 0);
	}

	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		// Our routes send a readable `error`; anything else (a proxy page, a crash) gets a general message.
		const message =
			typeof data.error === "string" && data.error ? data.error
			: response.status >= 500 ? SERVER_TROUBLE
			: `Request failed (${response.status}).`;
		throw new GuessTheDrawingApiError(message, response.status, data.game ? { game: data.game, stats: data.stats ?? null } : undefined);
	}
	// Cut off or replaced on the way (a hotel's login page, say).
	if (!data.game?.round) throw new GuessTheDrawingApiError(SERVER_TROUBLE, 500);
	return { game: data.game, stats: data.stats ?? null };
}

/** A new game, or the player's unfinished one. */
export const startGame = () => post("new-game", {});

export const loadGame = (gameId: string, signal?: AbortSignal) => post("game", { gameId }, signal);

/** `round` is the round the player was looking at, so a late request can't touch the one after it. */
export const sendGuess = (gameId: string, round: number, guess: string) => post("guess", { gameId, round, guess });

/** `timeUp`: the timer asks, not the player. */
export const skipRound = (gameId: string, round: number, timeUp: boolean) => post("skip", { gameId, round, timeUp });

export const nextRound = (gameId: string, round: number) => post("next", { gameId, round });
