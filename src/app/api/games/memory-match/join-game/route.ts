import { memoryMatchEngine } from "@/features/memory-match/engine";
import { memoryMatchStorage } from "@/features/memory-match/engine/storage";
import { publishGameAfterReply } from "@/features/memory-match/engine/publish";
import { GAME_NOT_FOUND_MESSAGE, memoryMatchRoute, readBody, reply } from "@/features/memory-match/route-handler";

/** Joins the room, or just returns it if this player is already in. Safe to call again. */
export const POST = memoryMatchRoute("join-game", async (request, ctx) => {
	const { gameId } = await readBody(request);
	if (typeof gameId !== "string") return Response.json({ error: "gameId is required" }, { status: 400 });
	ctx.gameId = gameId;

	const { player } = ctx;
	const outcome = await memoryMatchStorage.update(gameId, (existing) => {
		if (!memoryMatchEngine.canJoinGame(existing, player.id)) return { save: null, result: null };
		const game = memoryMatchEngine.addPlayerToGame(existing, player.id, player.username, player.avatar);
		return { save: game !== existing ? game : null, result: game };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });
	if (!outcome.result) return Response.json({ error: "This game already has two players." }, { status: 409 });

	if (outcome.save) publishGameAfterReply(outcome.save, ctx.socketId);
	return reply(outcome.result);
});
