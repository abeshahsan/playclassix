import { guessTheDrawingEngine } from "@/features/guess-the-drawing/engine";
import { act, badRequest, guessTheDrawingRoute, readBody } from "@/features/guess-the-drawing/route-handler";

/** Loads a game (opening the page, refresh, the hint). Ends the round if its time ran out in the meantime. */
export const POST = guessTheDrawingRoute("game", async (request, ctx) => {
	const { gameId } = await readBody(request);
	if (typeof gameId !== "string") return badRequest("gameId is required");

	return act(ctx, gameId, (game, now) =>
		game.playerId !== ctx.player.id ?
			{ game: null, error: "not_your_game" }
		:	{ game: guessTheDrawingEngine.settle(game, now), error: null },
	);
});
