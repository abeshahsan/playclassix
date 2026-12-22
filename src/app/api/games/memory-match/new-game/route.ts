import { isDifficulty, memoryMatchEngine } from "@/features/memory-match/engine";
import { memoryMatchStorage } from "@/features/memory-match/engine/storage";
import { memoryMatchRoute, readBody, reply } from "@/features/memory-match/route-handler";

export const POST = memoryMatchRoute("new-game", async (request, ctx) => {
	const { difficulty } = await readBody(request);
	if (!isDifficulty(difficulty)) {
		return Response.json({ error: "Choose easy, medium or hard." }, { status: 400 });
	}

	const { player } = ctx;
	const game = memoryMatchEngine.createGame({
		gameId: crypto.randomUUID(),
		hostId: player.id,
		hostUsername: player.username,
		hostAvatar: player.avatar,
		difficulty,
	});
	ctx.gameId = game.gameId;
	await memoryMatchStorage.save(game);

	return reply(game);
});
