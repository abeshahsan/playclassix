import { guessTheDrawingEngine } from "@/features/guess-the-drawing/engine";
import { act, badRequest, guessTheDrawingRoute, readBody } from "@/features/guess-the-drawing/route-handler";

/** Ends the round without a guess: the player gave up, or their timer reached zero. */
export const POST = guessTheDrawingRoute("skip", async (request, ctx) => {
	const { gameId, round, timeUp } = await readBody(request);
	if (typeof gameId !== "string" || typeof round !== "number") return badRequest("gameId and round are required");

	return act(ctx, gameId, (game, now) => guessTheDrawingEngine.skip(game, { round, playerId: ctx.player.id, now, timeUp: timeUp === true }));
});
