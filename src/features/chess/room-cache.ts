import { QueryClient } from "@tanstack/react-query";
import { ChessGameRoom } from "@/features/chess/types";

export const chessGameKey = (gameId: string) => ["chess", "game", gameId] as const;

/** Keep whichever state is newer. Pusher events, refetches and move responses can arrive in any order. */
export function newer(current: ChessGameRoom | undefined, incoming: ChessGameRoom): ChessGameRoom {
	return !current || incoming.version > current.version ? incoming : current;
}

export function acceptGame(queryClient: QueryClient, game: ChessGameRoom) {
	queryClient.setQueryData<ChessGameRoom>(chessGameKey(game.gameId), (current) => newer(current, game));
}
