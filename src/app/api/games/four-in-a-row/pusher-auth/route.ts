import { pusher } from "@/shared/utils/pusher";
import { fourInARowStorage } from "@/features/four-in-a-row/engine/storage";
import { FOUR_IN_A_ROW_CHANNEL_PREFIX } from "@/features/four-in-a-row/engine/constants";
import { GAME_NOT_FOUND_MESSAGE, fourInARowRoute } from "@/features/four-in-a-row/route-handler";

/**
 * Pusher asks here before letting a browser into a room's presence channel.
 * Only the room's two players get in; the user id Pusher shares is the cookie player id.
 */
export const POST = fourInARowRoute("pusher-auth", async (request, ctx) => {
	// pusher-js sends a form body: socket_id=…&channel_name=…
	const form = new URLSearchParams(await request.text().catch(() => ""));
	const socketId = form.get("socket_id");
	const channel = form.get("channel_name");
	if (!socketId || !channel?.startsWith(FOUR_IN_A_ROW_CHANNEL_PREFIX)) {
		return Response.json({ error: "socket_id and a Four in a Row channel_name are required" }, { status: 400 });
	}

	const gameId = channel.slice(FOUR_IN_A_ROW_CHANNEL_PREFIX.length);
	ctx.gameId = gameId;
	const game = await fourInARowStorage.get(gameId);
	if (!game) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const player = game.players.find((p) => p.id === ctx.player.id);
	if (!player) return Response.json({ error: "You're not a player in this game." }, { status: 403 });

	return Response.json(
		pusher.authorizeChannel(socketId, channel, { user_id: player.id, user_info: { username: player.username } }),
	);
});
