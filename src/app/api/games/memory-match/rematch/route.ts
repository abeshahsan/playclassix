import { memoryMatchEngine } from "@/features/memory-match/engine";
import { memoryMatchStorage } from "@/features/memory-match/engine/storage";
import { publishGameAfterReply } from "@/features/memory-match/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, memoryMatchRoute, readBody, reply } from "@/features/memory-match/route-handler";

export const POST = memoryMatchRoute("rematch", async (request, ctx) => {
	const { gameId, round } = await readBody(request);
	if (typeof gameId !== "string" || typeof round !== "number") {
		return Response.json({ error: "gameId and round are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await memoryMatchStorage.update(gameId, (game) => {
		const result = memoryMatchEngine.startRematch(game, ctx.player.id, round);
		// Unchanged (the other player already started this rematch) or refused: nothing to save.
		return { save: result.success && result.game !== game ? result.game : null, result: { result, game } };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const { result, game } = outcome.result;
	if (!result.success) {
		// Only a player gets the room back with the error.
		if (result.error.type === "not_a_player") {
			return Response.json({ error: "You're not a player in this game." }, { status: 403 });
		}
		return reply(game, { status: 409, error: "A rematch can't start yet." });
	}

	if (outcome.save) publishGameAfterReply(outcome.save, ctx.socketId);

	return reply(result.game);
});
