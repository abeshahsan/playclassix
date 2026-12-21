import { guessTheWordEngine } from "@/features/guess-the-word/engine";
import { guessTheWordStorage } from "@/features/guess-the-word/engine/storage";
import { GuessTheWordErrorType, GuessTheWordStats } from "@/features/guess-the-word/types";
import {
	GAME_NOT_FOUND_MESSAGE,
	NOT_YOUR_GAME_MESSAGE,
	guessTheWordRoute,
	readBody,
	reply,
} from "@/features/guess-the-word/route-handler";
import { isAllowedGuess } from "@/features/guess-the-word/words";

const ERRORS: Record<GuessTheWordErrorType, { message: string; status: number }> = {
	not_your_game: { message: NOT_YOUR_GAME_MESSAGE, status: 403 },
	game_over: { message: "This game is over.", status: 409 },
	stale_guess: { message: "The game changed in another tab. It's up to date now; try again.", status: 409 },
	invalid_guess: { message: "A guess is five letters, A to Z.", status: 400 },
	not_a_word: { message: "Not in the word list.", status: 422 },
};

export const POST = guessTheWordRoute("guess", async (request, ctx) => {
	const { gameId, guess, version } = await readBody(request);
	if (typeof gameId !== "string" || typeof guess !== "string" || typeof version !== "number") {
		return Response.json({ error: "gameId, guess and version are required" }, { status: 400 });
	}
	ctx.gameId = gameId;

	const outcome = await guessTheWordStorage.update(gameId, (game) => {
		const result = guessTheWordEngine.processGuess(game, { guess, version }, ctx.player.id, isAllowedGuess);
		return { save: result.success ? result.game : null, result: { result, game } };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const { result, game } = outcome.result;
	if (!result.success) {
		const error = ERRORS[result.error.type];
		// Someone else's game stays hidden; otherwise send the current game so the browser catches up.
		if (result.error.type === "not_your_game") return Response.json({ error: error.message }, { status: error.status });
		return reply(game, { status: error.status, error: error.message });
	}

	const updated = result.game;
	if (updated.status === "in-progress") return reply(updated);

	// This guess ended the game: count it, once. If the stats can't be saved, the game still stands.
	let stats: GuessTheWordStats | null = null;
	try {
		stats = await guessTheWordStorage.addToStats(updated);
	} catch (error) {
		console.error(`[guess-the-word] stats update failed gameId=${gameId} player=${ctx.player.id}`, error);
	}
	return reply(updated, { stats });
});
