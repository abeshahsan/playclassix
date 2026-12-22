import { ApiError, postToGame } from "@/shared/utils/api-request";
import { TicTacToeGameRoom } from "@/features/tic-tac-toe/types";
import { SOCKET_ID_HEADER } from "@/features/tic-tac-toe/engine/constants";

let liveSocketId: string | undefined;

/** Set by the live connection while it is connected; requests then tell the server to skip this socket. */
export function setLiveSocketId(id: string | undefined) {
	liveSocketId = id;
}

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<TicTacToeGameRoom> {
	const { game } = await postToGame<{ game: TicTacToeGameRoom }>(`tic-tac-toe/${path}`, body, {
		signal,
		headers: liveSocketId ? { [SOCKET_ID_HEADER]: liveSocketId } : undefined,
	});
	return game;
}

/** The server's current room, when it sent one along with the error. */
export function gameFromError(error: Error): TicTacToeGameRoom | undefined {
	return error instanceof ApiError ? (error as ApiError<{ game: TicTacToeGameRoom }>).reply?.game : undefined;
}

export const createGame = () => post("new-game", {});

export const joinGame = (gameId: string, signal?: AbortSignal) => post("join-game", { gameId }, signal);

export const sendMove = (gameId: string, cell: number, version: number) => post("move", { gameId, cell, version });

export const requestRematch = (gameId: string, round: number) => post("rematch", { gameId, round });
