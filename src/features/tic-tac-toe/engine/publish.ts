import { after } from "next/server";
import { pusher } from "@/shared/utils/pusher";
import { TicTacToeGameRoom } from "@/features/tic-tac-toe/types";
import { TIC_TAC_TOE_EVENT_UPDATED, ticTacToeChannel } from "./constants";

/**
 * Tells the players about the new state, after the route has replied: the caller gets the state in the
 * reply, so it doesn't wait for the round trip to Pusher, and its own socket is left out (`exceptSocketId`).
 * Call only from a route, after saving.
 * A failed push is not fatal: clients keep the newest version and resync on reconnect and on window focus.
 */
export function publishGameAfterReply(game: TicTacToeGameRoom, exceptSocketId?: string): void {
	after(async () => {
		try {
			await pusher.trigger(
				ticTacToeChannel(game.gameId),
				TIC_TAC_TOE_EVENT_UPDATED,
				{ game },
				exceptSocketId ? { socket_id: exceptSocketId } : undefined,
			);
		} catch (error) {
			console.error(`[tic-tac-toe] pusher trigger failed gameId=${game.gameId} version=${game.version}`, error);
		}
	});
}
