import { chessEngine } from "@/features/chess/engine";
import { chessStorage } from "@/features/chess/engine/storage";
import { publishGameAfterReply } from "@/features/chess/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, readBody, chessRoute } from "@/features/chess/route-handler";

const ERRORS: Record<string, { message: string; status: number }> = {
	game_not_in_progress: { message: "This round is over.", status: 409 },
	not_a_player: { message: "You're not a player in this game.", status: 403 },
	not_your_turn: { message: "It's not your turn.", status: 409 },
	stale_move: { message: "The board changed before your move arrived. Try again.", status: 409 },
	illegal_move: { message: "That move isn't legal.", status: 422 },
	promotion_required: { message: "Choose a piece for the pawn.", status: 422 },
};

export const POST = chessRoute("move", async (request, ctx) => {
	const { gameId, from, to, promotion, round, ply } = await readBody(request);
	if (
		typeof gameId !== "string" ||
		typeof from !== "string" ||
		typeof to !== "string" ||
		(promotion !== undefined && typeof promotion !== "string") ||
		typeof round !== "number" ||
		typeof ply !== "number"
	) {
		return Response.json({ error: "gameId, from, to, round and ply are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await chessStorage.update(gameId, (game) => {
		const result = chessEngine.processMove(game, { from, to, promotion, round, ply }, ctx.player.id);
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
