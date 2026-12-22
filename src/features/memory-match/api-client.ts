import { ApiError, postToGame } from "@/shared/utils/api-request";
import { MemoryMatchGameDifficulty, MemoryMatchView } from "@/features/memory-match/types";
import { SOCKET_ID_HEADER } from "@/features/memory-match/engine/constants";

let liveSocketId: string | undefined;

/** Set by the live connection while it is connected; requests then tell the server to skip this socket. */
export function setLiveSocketId(id: string | undefined) {
	liveSocketId = id;
}

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<MemoryMatchView> {
	const { game } = await postToGame<{ game: MemoryMatchView }>(`memory-match/${path}`, body, {
		signal,
		headers: liveSocketId ? { [SOCKET_ID_HEADER]: liveSocketId } : undefined,
	});
	return game;
}

/** The server's current room, when it sent one along with the error. */
export function gameFromError(error: Error): MemoryMatchView | undefined {
	return error instanceof ApiError ? (error as ApiError<{ game: MemoryMatchView }>).reply?.game : undefined;
}

export const createGame = (difficulty: MemoryMatchGameDifficulty) => post("new-game", { difficulty });

export const joinGame = (gameId: string, signal?: AbortSignal) => post("join-game", { gameId }, signal);

export const sendMove = (gameId: string, cardId: number, version: number) => post("move", { gameId, cardId, version });

export const requestRematch = (gameId: string, round: number) => post("rematch", { gameId, round });
