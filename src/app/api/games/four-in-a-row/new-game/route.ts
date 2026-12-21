import { fourInARowEngine } from "@/features/four-in-a-row/engine";
import { fourInARowStorage } from "@/features/four-in-a-row/engine/storage";
import { fourInARowRoute } from "@/features/four-in-a-row/route-handler";

export const POST = fourInARowRoute("new-game", async (_request, ctx) => {
	const { player } = ctx;
	const game = fourInARowEngine.createGame({
		gameId: crypto.randomUUID(),
		hostId: player.id,
		hostUsername: player.username,
		hostAvatar: player.avatar,
	});
	ctx.gameId = game.gameId;
	await fourInARowStorage.save(game);

	return Response.json({ game });
});
