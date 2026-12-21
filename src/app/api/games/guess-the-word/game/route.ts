import { guessTheWordStorage } from "@/features/guess-the-word/engine/storage";
import {
	GAME_NOT_FOUND_MESSAGE,
	NOT_YOUR_GAME_MESSAGE,
	guessTheWordRoute,
	readBody,
	reply,
} from "@/features/guess-the-word/route-handler";

/** Loads a game (opening the page, refresh). Only its player may see it. */
export const POST = guessTheWordRoute("game", async (request, ctx) => {
	const { gameId } = await readBody(request);
	if (typeof gameId !== "string") return Response.json({ error: "gameId is required" }, { status: 400 });
	ctx.gameId = gameId;

	const game = await guessTheWordStorage.get(gameId);
	if (!game) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });
	if (game.playerId !== ctx.player.id) return Response.json({ error: NOT_YOUR_GAME_MESSAGE }, { status: 403 });

	return reply(game);
});
