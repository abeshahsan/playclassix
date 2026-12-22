import { ApiError, postToGame } from "@/shared/utils/api-request";
import { ChessAction, ChessGameRoom, ChessMoveParams } from "@/features/chess/types";
import { SOCKET_ID_HEADER } from "@/features/chess/engine/constants";

let liveSocketId: string | undefined;

/** Set by the live connection while it is connected; requests then tell the server to skip this socket. */
export function setLiveSocketId(id: string | undefined) {
	liveSocketId = id;
}

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<ChessGameRoom> {
	const { game } = await postToGame<{ game: ChessGameRoom }>(`chess/${path}`, body, {
		signal,
		headers: liveSocketId ? { [SOCKET_ID_HEADER]: liveSocketId } : undefined,
	});
	return game;
}

/** The server's current room, when it sent one along with the error. */
export function gameFromError(error: Error): ChessGameRoom | undefined {
	return error instanceof ApiError ? (error as ApiError<{ game: ChessGameRoom }>).reply?.game : undefined;
}

export const createGame = () => post("new-game", {});

export const joinGame = (gameId: string, signal?: AbortSignal) => post("join-game", { gameId }, signal);

export const sendMove = (gameId: string, move: ChessMoveParams) => post("move", { gameId, ...move });

export const sendAction = (gameId: string, action: ChessAction, round: number) => post("action", { gameId, action, round });

export const requestRematch = (gameId: string, round: number) => post("rematch", { gameId, round });
