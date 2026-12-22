import { ChessAction, ChessGameRoom, ChessMoveParams } from "@/features/chess/types";
import { SOCKET_ID_HEADER } from "@/features/chess/engine/constants";

/**
 * Error from our API, with a message fit to show the player. `status` is the HTTP status, or 0 when the
 * request never reached the server. `game` is the server's current state when the server sends it.
 */
export class ChessApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly game?: ChessGameRoom,
	) {
		super(message);
	}

	/** Worth trying again: no connection, or trouble on the server. */
	get retryable() {
		return this.status === 0 || this.status >= 500;
	}
}

let liveSocketId: string | undefined;

/** Set by the live connection while it is connected; requests then tell the server to skip this socket. */
export function setLiveSocketId(id: string | undefined) {
	liveSocketId = id;
}

const NO_CONNECTION = "Can't reach the server. Check your connection and try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Try again in a moment.";

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
	let response: Response;
	try {
		response = await fetch(`/api/games/chess/${path}`, {
			method: "POST",
			headers: { "Content-Type": "application/json", ...(liveSocketId && { [SOCKET_ID_HEADER]: liveSocketId }) },
			body: JSON.stringify(body),
			signal,
		});
	} catch (error) {
		// A cancelled request is not a connection problem; let the caller see the abort.
		if (signal?.aborted) throw error;
		throw new ChessApiError(NO_CONNECTION, 0);
	}

	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		// Our routes send a readable `error`; anything else (a proxy page, a crash) gets a general message.
		const message =
			typeof data.error === "string" && data.error ? data.error
			: response.status >= 500 ? SERVER_TROUBLE
			: `Request failed (${response.status}).`;
		throw new ChessApiError(message, response.status, data.game);
	}
	return data as T;
}

export async function createGame(): Promise<ChessGameRoom> {
	const { game } = await post<{ game: ChessGameRoom }>("new-game", {});
	return game;
}

export async function joinGame(gameId: string, signal?: AbortSignal): Promise<ChessGameRoom> {
	const { game } = await post<{ game: ChessGameRoom }>("join-game", { gameId }, signal);
	return game;
}

export async function sendMove(gameId: string, move: ChessMoveParams): Promise<ChessGameRoom> {
	const { game } = await post<{ game: ChessGameRoom }>("move", { gameId, ...move });
	return game;
}

export async function sendAction(gameId: string, action: ChessAction, round: number): Promise<ChessGameRoom> {
	const { game } = await post<{ game: ChessGameRoom }>("action", { gameId, action, round });
	return game;
}

export async function requestRematch(gameId: string, round: number): Promise<ChessGameRoom> {
	const { game } = await post<{ game: ChessGameRoom }>("rematch", { gameId, round });
	return game;
}
