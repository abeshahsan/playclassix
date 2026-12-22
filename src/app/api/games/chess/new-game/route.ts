import { chessEngine } from "@/features/chess/engine";
import { chessStorage } from "@/features/chess/engine/storage";
import { chessRoute } from "@/features/chess/route-handler";

export const POST = chessRoute("new-game", async (_request, ctx) => {
	const { player } = ctx;
	const game = chessEngine.createGame({
		gameId: crypto.randomUUID(),
		hostId: player.id,
		hostUsername: player.username,
		hostAvatar: player.avatar,
	});
	ctx.gameId = game.gameId;
	await chessStorage.save(game);

	return Response.json({ game });
});
