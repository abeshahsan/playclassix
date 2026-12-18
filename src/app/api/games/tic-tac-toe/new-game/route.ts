import { ticTacToeEngine } from "@/features/tic-tac-toe/engine";
import { ticTacToeStorage } from "@/features/tic-tac-toe/engine/storage";
import { ticTacToeRoute } from "@/features/tic-tac-toe/route-handler";

export const POST = ticTacToeRoute("new-game", async (_request, ctx) => {
	const { player } = ctx;
	const game = ticTacToeEngine.createGame({
		gameId: crypto.randomUUID(),
		hostId: player.id,
		hostUsername: player.username,
		hostAvatar: player.avatar,
	});
	ctx.gameId = game.gameId;
	await ticTacToeStorage.save(game);

	return Response.json({ game });
});
