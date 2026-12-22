import { after } from "next/server";
import { pusher } from "@/shared/utils/pusher";
import { ChessGameRoom, ChessUpdate } from "@/features/chess/types";
import { CHESS_EVENT_UPDATED, chessChannel } from "./constants";

// Pusher refuses messages over 10 KB. A room passes that at around 1,200 moves; then only a "something
// changed" note goes out and the browser fetches the room.
const MAX_MESSAGE_BYTES = 9_000;

export function updateMessage(game: ChessGameRoom): ChessUpdate {
	const full = { game };
	return Buffer.byteLength(JSON.stringify(full)) <= MAX_MESSAGE_BYTES ? full : { version: game.version };
}

/**
 * Tells the players about the new state, after the route has replied: the caller gets the state in the
 * reply, so it doesn't wait for the round trip to Pusher, and its own socket is left out (`exceptSocketId`).
 * Call only from a route, after saving.
 * A failed push is not fatal: clients keep the newest version and resync on reconnect and on window focus.
 */
export function publishGameAfterReply(game: ChessGameRoom, exceptSocketId?: string): void {
	after(async () => {
		try {
			await pusher.trigger(
				chessChannel(game.gameId),
				CHESS_EVENT_UPDATED,
				updateMessage(game),
				exceptSocketId ? { socket_id: exceptSocketId } : undefined,
			);
		} catch (error) {
			console.error(`[chess] pusher trigger failed gameId=${game.gameId} version=${game.version}`, error);
		}
	});
}
