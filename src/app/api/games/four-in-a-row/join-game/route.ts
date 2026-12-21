import { fourInARowEngine } from "@/features/four-in-a-row/engine";
import { fourInARowStorage } from "@/features/four-in-a-row/engine/storage";
import { publishGameAfterReply } from "@/features/four-in-a-row/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, readBody, fourInARowRoute } from "@/features/four-in-a-row/route-handler";

/** Joins the room, or just returns it if this player is already in. Safe to call again. */
export const POST = fourInARowRoute("join-game", async (request, ctx) => {
	const { gameId } = await readBody(request);
	if (typeof gameId !== "string") return Response.json({ error: "gameId is required" }, { status: 400 });
	ctx.gameId = gameId;

	const { player } = ctx;
	const outcome = await fourInARowStorage.update(gameId, (existing) => {
		if (!fourInARowEngine.canJoinGame(existing, player.id)) return { save: null, result: null };
		const game = fourInARowEngine.addPlayerToGame(existing, player.id, player.username, player.avatar);
		return { save: game !== existing ? game : null, result: game };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });
	if (!outcome.result) return Response.json({ error: "This game already has two players." }, { status: 409 });

	if (outcome.save) publishGameAfterReply(outcome.save, ctx.socketId);
	return Response.json({ game: outcome.result });
});
