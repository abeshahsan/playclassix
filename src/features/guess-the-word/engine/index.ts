import {
	GuessRow,
	GuessTheWordErrorType,
	GuessTheWordGame,
	GuessTheWordGuessParams,
	GuessTheWordStats,
	GuessTheWordView,
	LetterMark,
} from "@/features/guess-the-word/types";
import { MAX_GUESSES, WORD_LENGTH } from "./constants";

// Pure rules, no word lists: the server passes `isWord`, so the browser can use this file without the lists.

/**
 * Marks each letter of `guess` against `answer`. Letters in the right place are "correct". The rest are
 * "present" only as many times as the answer still has that letter left over: guessing "geese" for "those"
 * marks one e (the last, in the right place), and the other two are "absent".
 */
export function scoreGuess(guess: string, answer: string): LetterMark[] {
	const marks: LetterMark[] = Array(guess.length).fill("absent");
	const left = new Map<string, number>();

	for (let i = 0; i < guess.length; i++) {
		if (guess[i] === answer[i]) marks[i] = "correct";
		else left.set(answer[i], (left.get(answer[i]) ?? 0) + 1);
	}
	for (let i = 0; i < guess.length; i++) {
		if (marks[i] === "correct") continue;
		const count = left.get(guess[i]) ?? 0;
		if (count > 0) {
			marks[i] = "present";
			left.set(guess[i], count - 1);
		}
	}
	return marks;
}

/** Lower case, trimmed. Whether it is five letters a–z is checked separately. */
export const normaliseGuess = (guess: string) => guess.trim().toLowerCase();

const LETTERS_ONLY = new RegExp(`^[a-z]{${WORD_LENGTH}}$`);
export const isWellFormed = (word: string) => LETTERS_ONLY.test(word);

function createGame(params: { gameId: string; playerId: string; answer: string; now?: number }): GuessTheWordGame {
	return {
		gameId: params.gameId,
		playerId: params.playerId,
		answer: params.answer,
		guesses: [],
		status: "in-progress",
		version: 1,
		createdAt: params.now ?? Date.now(),
	};
}

type GuessResult = { success: true; game: GuessTheWordGame } | { success: false; error: { type: GuessTheWordErrorType } };

function processGuess(
	game: GuessTheWordGame,
	params: GuessTheWordGuessParams,
	playerId: string,
	isWord: (word: string) => boolean,
): GuessResult {
	const fail = (type: GuessTheWordErrorType): GuessResult => ({ success: false, error: { type } });

	if (game.playerId !== playerId) return fail("not_your_game");
	if (game.status !== "in-progress") return fail("game_over");
	if (params.version !== game.version) return fail("stale_guess");

	const word = normaliseGuess(params.guess);
	if (!isWellFormed(word)) return fail("invalid_guess");
	if (!isWord(word)) return fail("not_a_word");

	const row: GuessRow = { word, marks: scoreGuess(word, game.answer) };
	const guesses = [...game.guesses, row];
	const status =
		word === game.answer ? "won"
		: guesses.length >= MAX_GUESSES ? "lost"
		: "in-progress";

	return { success: true, game: { ...game, guesses, status, version: game.version + 1 } };
}

/** The game as the browser may see it: no answer until the game is over. */
function toView(game: GuessTheWordGame): GuessTheWordView {
	return {
		gameId: game.gameId,
		guesses: game.guesses,
		status: game.status,
		version: game.version,
		answer: game.status === "in-progress" ? null : game.answer,
	};
}

export const emptyStats = (): GuessTheWordStats => ({
	played: 0,
	won: 0,
	currentStreak: 0,
	maxStreak: 0,
	distribution: Array(MAX_GUESSES).fill(0),
});

/** Stats after one more finished game. */
function addResult(stats: GuessTheWordStats, game: GuessTheWordGame): GuessTheWordStats {
	if (game.status === "in-progress") return stats;
	const won = game.status === "won";
	const currentStreak = won ? stats.currentStreak + 1 : 0;
	const distribution = [...stats.distribution];
	if (won) distribution[game.guesses.length - 1] += 1;
	return {
		played: stats.played + 1,
		won: stats.won + (won ? 1 : 0),
		currentStreak,
		maxStreak: Math.max(stats.maxStreak, currentStreak),
		distribution,
	};
}

export const guessTheWordEngine = { createGame, processGuess, toView, addResult };

/** Best mark seen so far for each letter, for colouring the on-screen keyboard. */
export function letterMarks(guesses: GuessRow[]): Map<string, LetterMark> {
	const rank: Record<LetterMark, number> = { absent: 0, present: 1, correct: 2 };
	const best = new Map<string, LetterMark>();
	for (const { word, marks } of guesses) {
		for (let i = 0; i < word.length; i++) {
			const current = best.get(word[i]);
			if (!current || rank[marks[i]] > rank[current]) best.set(word[i], marks[i]);
		}
	}
	return best;
}
