import { after } from "next/server";
import { pusher } from "@/shared/utils/pusher";
import { MemoryMatchGameRoom } from "@/features/memory-match/types";
import { toView } from "./index";
import { MEMORY_MATCH_EVENT_UPDATED, memoryMatchChannel } from "./constants";

/**
 * Tells the players about the new state, after the route has replied: the caller gets the state in the
 * reply, so it doesn't wait for the round trip to Pusher, and its own socket is left out (`exceptSocketId`).
 * Cards that are face down go out without their picture.
 * Call only from a route, after saving.
 * A failed push is not fatal: clients keep the newest version and resync on reconnect and on window focus.
 */
export function publishGameAfterReply(game: MemoryMatchGameRoom, exceptSocketId?: string): void {
	after(async () => {
		try {
			await pusher.trigger(
				memoryMatchChannel(game.gameId),
				MEMORY_MATCH_EVENT_UPDATED,
				{ game: toView(game) },
				exceptSocketId ? { socket_id: exceptSocketId } : undefined,
			);
		} catch (error) {
			console.error(`[memory-match] pusher trigger failed gameId=${game.gameId} version=${game.version}`, error);
		}
	});
}
