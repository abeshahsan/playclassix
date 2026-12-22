import { guessTheDrawingEngine } from "@/features/guess-the-drawing/engine";
import { act, badRequest, guessTheDrawingRoute, readBody } from "@/features/guess-the-drawing/route-handler";

/** Starts the round after `round`, once that one is over. */
export const POST = guessTheDrawingRoute("next", async (request, ctx) => {
	const { gameId, round } = await readBody(request);
	if (typeof gameId !== "string" || typeof round !== "number") return badRequest("gameId and round are required");

	return act(ctx, gameId, (game, now) => guessTheDrawingEngine.next(game, { round, playerId: ctx.player.id, now }));
});
