import { guessTheDrawingEngine } from "@/features/guess-the-drawing/engine";
import { guessTheDrawingStorage } from "@/features/guess-the-drawing/engine/storage";
import { act, guessTheDrawingRoute, reply } from "@/features/guess-the-drawing/route-handler";
import { pickSketches } from "@/features/guess-the-drawing/sketches";

/** Starts a game with new random sketches; the first round begins at once. An unfinished game comes back instead. */
export const POST = guessTheDrawingRoute("new-game", async (_request, ctx) => {
	const { player } = ctx;

	const current = await guessTheDrawingStorage.getCurrent(player.id);
	if (current && current.playerId === player.id && current.status === "in-progress") {
		const settled = guessTheDrawingEngine.settle(current, Date.now());
		// If time running out was all that was left of it, that game is over: count it and start a new one.
		if (settled?.status !== "finished") {
			return act(ctx, current.gameId, (game, now) => ({ game: guessTheDrawingEngine.settle(game, now), error: null }));
		}
		await act(ctx, current.gameId, (game, now) => ({ game: guessTheDrawingEngine.settle(game, now), error: null }));
	}

	const game = guessTheDrawingEngine.createGame({
		gameId: crypto.randomUUID(),
		playerId: player.id,
		picks: pickSketches(),
		now: Date.now(),
	});
	ctx.gameId = game.gameId;
	await guessTheDrawingStorage.create(game);
	return reply(game);
});
