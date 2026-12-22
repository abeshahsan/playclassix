import { ticTacToeEngine } from "@/features/tic-tac-toe/engine";
import { ticTacToeStorage } from "@/features/tic-tac-toe/engine/storage";
import { publishGameAfterReply } from "@/features/tic-tac-toe/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, readBody, ticTacToeRoute } from "@/features/tic-tac-toe/route-handler";

const ERRORS: Record<string, { message: string; status: number }> = {
	game_not_in_progress: { message: "This round is over.", status: 409 },
	not_a_player: { message: "You're not a player in this game.", status: 403 },
	not_your_turn: { message: "It's not your turn.", status: 409 },
	invalid_cell: { message: "That isn't a square on the board.", status: 400 },
	cell_taken: { message: "That square is already taken.", status: 409 },
	stale_move: { message: "The board changed before your move arrived. Try again.", status: 409 },
};

export const POST = ticTacToeRoute("move", async (request, ctx) => {
	const { gameId, cell, version } = await readBody(request);
	if (typeof gameId !== "string" || typeof cell !== "number" || typeof version !== "number") {
		return Response.json({ error: "gameId, cell and version are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await ticTacToeStorage.update(gameId, (game) => {
		const result = ticTacToeEngine.processMove(game, { cell, version }, ctx.player.id);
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
