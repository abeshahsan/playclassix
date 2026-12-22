import { fourInARowEngine } from "@/features/four-in-a-row/engine";
import { fourInARowStorage } from "@/features/four-in-a-row/engine/storage";
import { publishGameAfterReply } from "@/features/four-in-a-row/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, readBody, fourInARowRoute } from "@/features/four-in-a-row/route-handler";

const ERRORS: Record<string, { message: string; status: number }> = {
	game_not_in_progress: { message: "This round is over.", status: 409 },
	not_a_player: { message: "You're not a player in this game.", status: 403 },
	not_your_turn: { message: "It's not your turn.", status: 409 },
	invalid_column: { message: "That isn't a column on the board.", status: 400 },
	column_full: { message: "That column is full.", status: 409 },
	stale_move: { message: "The board changed before your move arrived. Try again.", status: 409 },
};

export const POST = fourInARowRoute("move", async (request, ctx) => {
	const { gameId, column, version } = await readBody(request);
	if (typeof gameId !== "string" || typeof column !== "number" || typeof version !== "number") {
		return Response.json({ error: "gameId, column and version are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await fourInARowStorage.update(gameId, (game) => {
		const result = fourInARowEngine.processMove(game, { column, version }, ctx.player.id);
		return { save: result.success ? result.game : null, result: { result, game } };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const { result, game } = outcome.result;
	if (!result.success) {
		const error = ERRORS[result.error.type] ?? { message: "That move isn't allowed.", status: 400 };
		// Only a player gets the room back with the error.
		const isPlayer = game.players.some((p) => p.id === ctx.player.id);
		return Response.json({ error: error.message, ...(isPlayer && { game }) }, { status: error.status });
	}

	publishGameAfterReply(result.game, ctx.socketId);

	return Response.json({ game: result.game });
});
