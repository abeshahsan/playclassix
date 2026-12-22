import { fourInARowEngine } from "@/features/four-in-a-row/engine";
import { fourInARowStorage } from "@/features/four-in-a-row/engine/storage";
import { publishGameAfterReply } from "@/features/four-in-a-row/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, readBody, fourInARowRoute } from "@/features/four-in-a-row/route-handler";

export const POST = fourInARowRoute("rematch", async (request, ctx) => {
	const { gameId, round } = await readBody(request);
	if (typeof gameId !== "string" || typeof round !== "number") {
		return Response.json({ error: "gameId and round are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await fourInARowStorage.update(gameId, (game) => {
		const result = fourInARowEngine.startRematch(game, ctx.player.id, round);
		// Unchanged (the other player already started this rematch) or refused: nothing to save.
		return { save: result.success && result.game !== game ? result.game : null, result: { result, game } };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const { result, game } = outcome.result;
	if (!result.success) {
		const notPlayer = result.error.type === "not_a_player";
		return Response.json(
			// Only a player gets the room back with the error.
			notPlayer ? { error: "You're not a player in this game." } : { error: "A rematch can't start yet.", game },
			{ status: notPlayer ? 403 : 409 },
		);
	}

	if (outcome.save) publishGameAfterReply(outcome.save, ctx.socketId);

	return Response.json({ game: result.game });
});
