// Run: npx tsx --test src/features/guess-the-word/engine/engine.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { guessTheWordEngine as engine, emptyStats, letterMarks, scoreGuess } from "./index";
import { MAX_GUESSES } from "./constants";
import { isAllowedGuess, pickAnswer } from "../words";
import { ANSWERS } from "../words/answers";
import { ALLOWED_GUESSES } from "../words/allowed";
import { GuessTheWordGame } from "../types";

const ME = "player-a";

const marks = (guess: string, answer: string) =>
	scoreGuess(guess, answer)
		.map((m) => (m === "correct" ? "C" : m === "present" ? "P" : "-"))
		.join("");

function newGame(answer = "crane"): GuessTheWordGame {
	return engine.createGame({ gameId: "g1", playerId: ME, answer, now: 0 });
}

/** Guesses in order; fails the test on any rejected guess. */
function play(game: GuessTheWordGame, words: string[]): GuessTheWordGame {
	for (const guess of words) {
		const result = engine.processGuess(game, { guess, version: game.version }, ME, isAllowedGuess);
		assert.ok(result.success, `${guess} rejected: ${!result.success && result.error.type}`);
		game = result.game;
	}
	return game;
}

function guessError(game: GuessTheWordGame, guess: string, playerId = ME, version = game.version) {
	const result = engine.processGuess(game, { guess, version }, playerId, isAllowedGuess);
	return result.success ? null : result.error.type;
}

test("marks: right place, wrong place, not in word", () => {
	assert.equal(marks("crane", "crane"), "CCCCC");
	assert.equal(marks("react", "crane"), "PPCP-");
	assert.equal(marks("fluid", "crane"), "-----");
});

test("marks: a repeated letter counts only as often as the answer has it", () => {
	// One e in "those", already matched in place: the other two e's are absent.
	assert.equal(marks("geese", "those"), "---CC");
	// Two l's guessed, one in the answer and in the wrong place: only the first is marked. Same for the a's.
	assert.equal(marks("llama", "angle"), "P-P--");
	// Three e's guessed, two in the answer: the one in place is correct, the first other one present, the rest absent.
	assert.equal(marks("eerie", "there"), "P-P-C");
	// Two o's guessed and two in the answer: one in place, one elsewhere.
	assert.equal(marks("robot", "floor"), "PP-C-");
});

test("a correct guess wins and shows the answer", () => {
	const game = play(newGame(), ["slate", "crane"]);
	assert.equal(game.status, "won");
	assert.equal(game.guesses.length, 2);
	assert.equal(game.version, 3);
	assert.equal(engine.toView(game).answer, "crane");
});

test("six wrong guesses lose; the answer stays hidden until then", () => {
	let game = newGame();
	const words = ["slate", "pious", "dough", "might", "lucky", "brown"];
	for (const [i, word] of words.entries()) {
		game = play(game, [word]);
		assert.equal(game.status, i < MAX_GUESSES - 1 ? "in-progress" : "lost");
		assert.equal(engine.toView(game).answer, i < MAX_GUESSES - 1 ? null : "crane");
	}
	assert.equal(guessError(game, "crane"), "game_over");
});

test("the view never carries the stored answer while playing", () => {
	const view = engine.toView(play(newGame(), ["slate"]));
	assert.equal(JSON.stringify(view).includes("crane"), false);
});

test("guesses are cleaned up: case and spaces", () => {
	const game = play(newGame(), [" CRANE "]);
	assert.equal(game.guesses[0].word, "crane");
	assert.equal(game.status, "won");
});

test("rejected guesses: wrong player, stale version, bad shape, not a word", () => {
	const game = newGame();
	assert.equal(guessError(game, "slate", "someone-else"), "not_your_game");
	assert.equal(guessError(game, "slate", ME, game.version - 1), "stale_guess");
	assert.equal(guessError(game, "slat"), "invalid_guess");
	assert.equal(guessError(game, "slates"), "invalid_guess");
	assert.equal(guessError(game, "sl4te"), "invalid_guess");
	assert.equal(guessError(game, "café!"), "invalid_guess");
	assert.equal(guessError(game, "xqzvw"), "not_a_word");
	// Nothing changed.
	assert.equal(game.guesses.length, 0);
	assert.equal(game.version, 1);
});

test("stats: wins, losses, streaks, guess spread", () => {
	let stats = emptyStats();
	stats = engine.addResult(stats, play(newGame(), ["slate", "crane"]));
	stats = engine.addResult(stats, play(newGame(), ["crane"]));
	assert.deepEqual(stats, { played: 2, won: 2, currentStreak: 2, maxStreak: 2, distribution: [1, 1, 0, 0, 0, 0] });

	const lost = play(newGame(), ["slate", "pious", "dough", "might", "lucky", "brown"]);
	stats = engine.addResult(stats, lost);
	assert.deepEqual(stats, { played: 3, won: 2, currentStreak: 0, maxStreak: 2, distribution: [1, 1, 0, 0, 0, 0] });

	// An unfinished game doesn't count.
	assert.equal(engine.addResult(stats, newGame()), stats);
});

test("keyboard colours keep the best mark per letter", () => {
	const game = play(newGame(), ["react", "crane"]);
	const best = letterMarks(game.guesses);
	assert.equal(best.get("r"), "correct"); // present first, then correct
	assert.equal(best.get("t"), "absent");
	assert.equal(best.get("z"), undefined);
});

test("word lists: answers are five letters, all allowed as guesses, no duplicates", () => {
	assert.ok(ANSWERS.length > 1000);
	assert.equal(new Set(ANSWERS).size, ANSWERS.length);
	for (const word of ANSWERS) {
		assert.match(word, /^[a-z]{5}$/);
		assert.ok(isAllowedGuess(word), word);
	}
	for (const word of ALLOWED_GUESSES) assert.match(word, /^[a-z]{5}$/);
});

test("pickAnswer covers the whole list", () => {
	assert.equal(pickAnswer(() => 0), ANSWERS[0]);
	assert.equal(pickAnswer(() => 0.999999), ANSWERS[ANSWERS.length - 1]);
});
