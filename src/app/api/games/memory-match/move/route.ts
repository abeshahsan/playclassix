import { memoryMatchEngine } from "@/features/memory-match/engine";
import { memoryMatchStorage } from "@/features/memory-match/engine/storage";
import { publishGameAfterReply } from "@/features/memory-match/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, memoryMatchRoute, readBody, reply } from "@/features/memory-match/route-handler";

const ERRORS: Record<string, { message: string; status: number }> = {
	game_not_in_progress: { message: "This round is over.", status: 409 },
	not_a_player: { message: "You're not a player in this game.", status: 403 },
	not_your_turn: { message: "It's not your turn.", status: 409 },
	invalid_card: { message: "That isn't a card on the board.", status: 400 },
	card_open: { message: "That card is already open.", status: 409 },
	stale_move: { message: "The board changed before your move arrived. Try again.", status: 409 },
};

export const POST = memoryMatchRoute("move", async (request, ctx) => {
	const { gameId, cardId, version } = await readBody(request);
	if (typeof gameId !== "string" || typeof cardId !== "number" || typeof version !== "number") {
		return Response.json({ error: "gameId, cardId and version are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await memoryMatchStorage.update(gameId, (game) => {
		const result = memoryMatchEngine.processMove(game, { cardId, version }, ctx.player.id);
		return { save: result.success ? result.game : null, result: { result, game } };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const { result, game } = outcome.result;
	if (!result.success) {
		const error = ERRORS[result.error.type] ?? { message: "That move isn't allowed.", status: 400 };
		// Only a player gets the room back with the error.
		const isPlayer = game.players.some((p) => p.id === ctx.player.id);
		if (!isPlayer) return Response.json({ error: error.message }, { status: error.status });
		return reply(game, { status: error.status, error: error.message });
	}

	publishGameAfterReply(result.game, ctx.socketId);

	return reply(result.game);
});
