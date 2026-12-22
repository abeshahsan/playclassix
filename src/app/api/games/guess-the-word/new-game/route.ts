import { guessTheWordEngine } from "@/features/guess-the-word/engine";
import { guessTheWordStorage } from "@/features/guess-the-word/engine/storage";
import { guessTheWordRoute, reply } from "@/features/guess-the-word/route-handler";
import { pickAnswer } from "@/features/guess-the-word/words";
import { getSecretPlayerId } from "@/shared/utils/player-from-cookies";

/**
 * Starts a game with a new random word. If the player still has one going, that one comes back instead,
 * so a hard word can't be skipped by starting over (and a lost tab is found again).
 */
export const POST = guessTheWordRoute("new-game", async (_request, ctx) => {
	const { player } = ctx;

	const current = await guessTheWordStorage.getCurrent(player.id);
	if (current && current.playerId === player.id && current.status === "in-progress") {
		ctx.gameId = current.gameId;
		return reply(current);
	}

	const secretId = await getSecretPlayerId();
	if (secretId) await guessTheWordStorage.adoptOldStats(player.id, secretId);

	const game = guessTheWordEngine.createGame({ gameId: crypto.randomUUID(), playerId: player.id, answer: pickAnswer() });
	ctx.gameId = game.gameId;
	await guessTheWordStorage.create(game);
	return reply(game);
});
