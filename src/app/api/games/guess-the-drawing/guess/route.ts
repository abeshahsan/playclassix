import { guessTheDrawingEngine } from "@/features/guess-the-drawing/engine";
import { act, badRequest, guessTheDrawingRoute, readBody } from "@/features/guess-the-drawing/route-handler";
import { acceptedNames, isDrawingWord } from "@/features/guess-the-drawing/sketches";

export const POST = guessTheDrawingRoute("guess", async (request, ctx) => {
	const { gameId, round, guess } = await readBody(request);
	if (typeof gameId !== "string" || typeof round !== "number" || typeof guess !== "string") {
		return badRequest("gameId, round and guess are required");
	}
	return act(ctx, gameId, (game, now) =>
		guessTheDrawingEngine.guess(game, { round, guess, playerId: ctx.player.id, now }, { acceptedNames, isDrawingWord }),
	);
});
