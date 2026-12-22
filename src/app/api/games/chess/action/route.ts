import { chessEngine } from "@/features/chess/engine";
import { chessStorage } from "@/features/chess/engine/storage";
import { publishGameAfterReply } from "@/features/chess/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, readBody, chessRoute } from "@/features/chess/route-handler";
import { CHESS_ACTIONS } from "@/features/chess/types";

const ERRORS: Record<string, { message: string; status: number }> = {
	game_not_in_progress: { message: "This round is over.", status: 409 },
	not_a_player: { message: "You're not a player in this game.", status: 403 },
	stale_round: { message: "That round is over.", status: 409 },
	already_offered: { message: "You've already offered a draw.", status: 409 },
	offer_too_soon: { message: "Make a move before offering a draw again.", status: 409 },
	no_draw_offer: { message: "There's no draw offer to answer.", status: 409 },
	cannot_claim: { message: "A draw can't be claimed in this position.", status: 409 },
};

/** Resign, and everything about draws: offer, accept, decline, claim. */
export const POST = chessRoute("action", async (request, ctx) => {
	const body = await readBody(request);
	const { gameId, round } = body;
	const action = CHESS_ACTIONS.find((a) => a === body.action);
	if (typeof gameId !== "string" || typeof round !== "number" || !action) {
		return Response.json({ error: "gameId, round and a known action are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await chessStorage.update(gameId, (game) => {
		const result = chessEngine.processAction(game, action, round, ctx.player.id);
		return { save: result.success ? result.game : null, result: { result, game } };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const { result, game } = outcome.result;
	if (!result.success) {
		const error = ERRORS[result.error.type] ?? { message: "That isn't allowed.", status: 400 };
		const isPlayer = game.players.some((p) => p.id === ctx.player.id);
		return Response.json({ error: error.message, ...(isPlayer && { game }) }, { status: error.status });
	}

	publishGameAfterReply(result.game, ctx.socketId);
	return Response.json({ game: result.game });
});
