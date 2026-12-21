import { GuessTheWordReply } from "@/features/guess-the-word/types";

/**
 * Error from our API, with a message fit to show the player. `status` is the HTTP status, or 0 when the
 * request never reached the server. `reply` is the server's current game when it sent one.
 */
export class GuessTheWordApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly reply?: GuessTheWordReply,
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

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<GuessTheWordReply> {
	let response: Response;
	try {
		response = await fetch(`/api/games/guess-the-word/${path}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
			signal,
		});
	} catch (error) {
		// A cancelled request is not a connection problem; let the caller see the abort.
		if (signal?.aborted) throw error;
		throw new GuessTheWordApiError(NO_CONNECTION, 0);
	}

	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		// Our routes send a readable `error`; anything else (a proxy page, a crash) gets a general message.
		const message =
			typeof data.error === "string" && data.error ? data.error
			: response.status >= 500 ? SERVER_TROUBLE
			: `Request failed (${response.status}).`;
		throw new GuessTheWordApiError(message, response.status, data.game ? { game: data.game, stats: data.stats ?? null } : undefined);
	}
	return { game: data.game, stats: data.stats ?? null };
}

/** A new game, or the player's unfinished one. */
export const startGame = () => post("new-game", {});

export const loadGame = (gameId: string, signal?: AbortSignal) => post("game", { gameId }, signal);

export const sendGuess = (gameId: string, guess: string, version: number) => post("guess", { gameId, guess, version });
