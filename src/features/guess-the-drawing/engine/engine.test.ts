// Run: npx tsx --test src/features/guess-the-drawing/engine/engine.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyStats, guessTheDrawingEngine as engine, pointsAfter, scoreOf } from "./index";
import { DRAWING_MS, GUESS_BURST, GUESS_INTERVAL_MS, HINT_MS, LATE_GUESS_MS, ROUND_MS, ROUNDS } from "./constants";
import { isOneLetterOff, matchGuess, normaliseGuess } from "./matching";
import { drawnSoFar, sketchUpTo } from "./replay";
import { acceptedNames, getSketch, isDrawingWord, pickSketches } from "../sketches";
import { DRAWING_WORDS } from "../sketches/words";
import { GuessTheDrawingGame, Sketch } from "../types";

const ME = "player-a";
const WORDS = ["house", "couch", "hot air balloon", "t-shirt", "leaf"];
const words = { acceptedNames, isDrawingWord };

const newGame = () => engine.createGame({ gameId: "g1", playerId: ME, picks: WORDS.map((word) => ({ word, sketch: 0 })), now: 0 });
const view = (game: GuessTheDrawingGame, now: number) => engine.toView(game, () => [], now);

function guess(game: GuessTheDrawingGame, text: string, now = 1000, round = game.current, playerId = ME) {
	return engine.guess(game, { round, guess: text, playerId, now }, words);
}
/** The action must go through; returns the changed game. */
function ok(result: { game: GuessTheDrawingGame | null; error: string | null }) {
	assert.equal(result.error, null);
	assert.ok(result.game);
	return result.game;
}
const match = (text: string, word: string) => matchGuess(text, acceptedNames(word), isDrawingWord);

test("matching: case, spaces, hyphens, accents, articles", () => {
	assert.equal(normaliseGuess("  The T-Shirt "), "tshirt");
	for (const text of ["T-shirt", "tshirt", "t shirt", "a T SHIRT", "shirt"]) assert.equal(match(text, "t-shirt"), "right", text);
	assert.equal(match("Hot-air balloon", "hot air balloon"), "right");
	assert.equal(match("hóuse", "house"), "right");
	assert.equal(match("ant", "ant"), "right"); // "an" is only an article when a space follows
});

test("matching: plurals both ways, other names", () => {
	assert.equal(match("houses", "house"), "right");
	assert.equal(match("grape", "grapes"), "right");
	assert.equal(match("strawberries", "strawberry"), "right");
	assert.equal(match("leaves", "leaf"), "right");
	assert.equal(match("knives", "knife"), "right");
	assert.equal(match("sofa", "couch"), "right");
	assert.equal(match("sofas", "couch"), "right");
	assert.equal(match("bike", "bicycle"), "right");
	assert.equal(match("bu", "bus"), "wrong");
});

test("matching: one letter off is close, unless it names something else", () => {
	assert.equal(match("huose", "house"), "close");
	assert.equal(match("hose", "house"), "close");
	assert.equal(match("housee", "house"), "close");
	assert.equal(match("mouse", "house"), "wrong");
	assert.equal(match("cat", "car"), "wrong");
	assert.equal(match("caz", "car"), "wrong"); // too short to call
	assert.equal(match("tree", "house"), "wrong");
	assert.ok(isOneLetterOff("ab", "ba"));
	assert.ok(!isOneLetterOff("abcd", "badc"));
	assert.ok(!isOneLetterOff("same", "same"));
});

test("points fall evenly from 100 to 20", () => {
	assert.equal(pointsAfter(0), 100);
	assert.equal(pointsAfter(ROUND_MS / 2), 60);
	assert.equal(pointsAfter(ROUND_MS), 20);
	assert.equal(pointsAfter(ROUND_MS + LATE_GUESS_MS), 20);
	assert.equal(pointsAfter(-5), 100);
});

test("wrong guesses are kept, a repeat is refused, the right one ends the round", () => {
	let game = ok(guess(newGame(), "castle"));
	game = ok(guess(game, "hoose"));
	assert.deepEqual(game.rounds[0].wrongGuesses, [{ text: "castle", close: false }, { text: "hoose", close: true }]);
	assert.equal(guess(game, "Castle ").error, "already_tried");
	game = ok(guess(game, "House", ROUND_MS / 2));
	assert.equal(game.rounds[0].outcome, "guessed");
	assert.equal(game.rounds[0].points, 60);
	assert.equal(game.status, "in-progress");
	assert.equal(guess(game, "house").error, "round_over");
});

test("refused: other player, other round, empty, too long", () => {
	const game = newGame();
	assert.equal(guess(game, "house", 0, 0, "someone").error, "not_your_game");
	assert.equal(guess(game, "house", 0, 1).error, "round_over");
	assert.equal(guess(game, "house", 0, -1).error, "round_over");
	assert.equal(guess(game, " -! ").error, "invalid_guess");
	assert.equal(guess(game, "x".repeat(41)).error, "invalid_guess");
	assert.equal(engine.skip(game, { round: 0, playerId: "someone", now: 0 }).error, "not_your_game");
	assert.equal(engine.next(game, { round: 0, playerId: "someone", now: 0 }).error, "not_your_game");
	assert.equal(game.version, 1);
});

test("time: a guess counts a moment late, then the round ends as time up", () => {
	const last = ok(guess(newGame(), "house", ROUND_MS + LATE_GUESS_MS));
	assert.equal(last.rounds[0].points, 20);
	const late = guess(newGame(), "house", ROUND_MS + LATE_GUESS_MS + 1);
	assert.equal(late.error, "time_up");
	assert.equal(late.game?.rounds[0].outcome, "timeout");
	assert.equal(late.game?.rounds[0].points, 0);
	assert.equal(engine.settle(newGame(), ROUND_MS), null);
	assert.equal(engine.settle(newGame(), ROUND_MS * 100)?.rounds[0].outcome, "timeout");
});

test("skip before the end is a skip, at the end it's time up", () => {
	assert.equal(ok(engine.skip(newGame(), { round: 0, playerId: ME, now: 10 })).rounds[0].outcome, "skipped");
	const ended = ok(engine.skip(newGame(), { round: 0, playerId: ME, now: ROUND_MS }));
	assert.equal(ended.rounds[0].outcome, "timeout");
	assert.equal(engine.skip(ended, { round: 0, playerId: ME, now: ROUND_MS }).error, "round_over");
});

test("the browser's timer can't end a round early, only the player can", () => {
	const game = newGame();
	assert.deepEqual(engine.skip(game, { round: 0, playerId: ME, now: ROUND_MS - 1, timeUp: true }), { game: null, error: null });
	assert.equal(ok(engine.skip(game, { round: 0, playerId: ME, now: ROUND_MS, timeUp: true })).rounds[0].outcome, "timeout");
});

test("guesses are limited: a few in a row, then one per interval, and the right word is held back too", () => {
	let game = newGame();
	for (let i = 0; i < GUESS_BURST; i++) game = ok(guess(game, `wrong${"abcdefgh"[i]}`, 0));
	assert.equal(guess(game, "house", 0).error, "too_fast");
	assert.equal(guess(game, "wronga", 0).error, "already_tried");
	assert.equal(ok(guess(game, "house", GUESS_INTERVAL_MS)).rounds[0].outcome, "guessed");
	// A script that never stops gets nowhere near all the words.
	let tried = 0;
	let robbed = newGame();
	for (let now = 0; now <= ROUND_MS; now += 50) {
		const result = guess(robbed, `q${"abcdefghijklmnopqrstuvwxyz"[tried % 26]}${"abcdefghijklmnopqrstuvwxyz"[Math.floor(tried / 26)]}zz`, now);
		if (result.error) continue;
		robbed = ok(result);
		tried++;
	}
	assert.ok(tried < DRAWING_WORDS.length / 3, `${tried} guesses`);
});

test("the sketch is sent only a little ahead of the pen, and whole once drawn or over", () => {
	const whole = getSketch("house", 0);
	const sent = (game: GuessTheDrawingGame, now: number) => engine.toView(game, () => whole, now).round;
	const ink = (sketch: Sketch) => sketch.reduce((sum, [xs, ys]) => sum + xs.reduce((d, x, i) => d + (i ? Math.hypot(x - xs[i - 1], ys[i] - ys[i - 1]) : 0), 0), 0);
	const start = sent(newGame(), 0);
	assert.ok(ink(start.sketch) < ink(whole) / 2);
	assert.ok(start.sketchMs < DRAWING_MS / 2);
	assert.deepEqual(start.size, sent(newGame(), ROUND_MS).size);
	assert.ok(ink(sent(newGame(), 2000).sketch) > ink(start.sketch));
	assert.deepEqual(sent(newGame(), DRAWING_MS).sketch, whole);
	assert.deepEqual(sent(ok(engine.skip(newGame(), { round: 0, playerId: ME, now: 1 })), 1).sketch, whole);
	assert.deepEqual(sketchUpTo(whole, 0), []);
});

test("next: only after a round is over, once, and the clock starts then", () => {
	const game = newGame();
	const early = engine.next(game, { round: 0, playerId: ME, now: 10 });
	assert.deepEqual(early, { game: null, error: "round_not_over" });
	const over = ok(engine.skip(game, { round: 0, playerId: ME, now: 10 }));
	const second = ok(engine.next(over, { round: 0, playerId: ME, now: 99_000 }));
	assert.equal(second.current, 1);
	assert.equal(view(second, 100_000).round.elapsedMs, 1000);
	assert.equal(engine.next(second, { round: 0, playerId: ME, now: 99_001 }).error, "round_over");
});

test("a whole game: score, end, stats", () => {
	let game = newGame();
	for (let i = 0; i < ROUNDS; i++) {
		const start = i * 100_000;
		game = i === 1 ? ok(engine.skip(game, { round: i, playerId: ME, now: start })) : ok(guess(game, WORDS[i], start));
		if (i < ROUNDS - 1) game = ok(engine.next(game, { round: i, playerId: ME, now: start + 100_000 }));
	}
	assert.equal(game.status, "finished");
	assert.equal(scoreOf(game), 400);
	assert.equal(engine.next(game, { round: 4, playerId: ME, now: 0 }).error, "game_over");
	assert.deepEqual(view(game, 0).results.map((r) => r.word), WORDS);

	const once = engine.addResult(emptyStats(), game);
	assert.deepEqual(once, { played: 1, bestScore: 400, totalScore: 400, guessed: 4 });
	assert.equal(engine.addResult(once, newGame()), once);
});

test("the view hides the word while the round is on, and gives the first letter only when due", () => {
	const game = newGame();
	const early = view(game, HINT_MS - 1);
	for (const word of WORDS) assert.ok(!JSON.stringify(early).includes(word), word);
	assert.equal(early.round.word, null);
	assert.equal(early.round.firstLetter, null);
	assert.deepEqual(early.round.letters, [5]);
	assert.equal(view(game, HINT_MS).round.firstLetter, "h");
	const over = view(ok(engine.skip(game, { round: 0, playerId: ME, now: 10 })), 10);
	assert.equal(over.round.word, "house");
	assert.ok(!JSON.stringify(over).includes("couch"));
	assert.deepEqual(over.results, []);
	assert.deepEqual(engine.toView({ ...game, current: 2 }, () => [], 0).round.letters, [3, 3, 7]);
	assert.deepEqual(engine.toView({ ...game, current: 3 }, () => [], 0).round.letters, [1, 5]);
});

test("replay: blank, partly, whole", () => {
	const sketch: Sketch = [[[0, 100], [0, 0]], [[0, 100], [50, 50]]];
	assert.deepEqual(drawnSoFar(sketch, 0), []);
	const half = drawnSoFar(sketch, 0.5);
	assert.equal(half.length, 1);
	assert.ok(Math.abs(half[0][1].x - 100) < 0.01);
	const quarter = drawnSoFar(sketch, 0.25);
	assert.ok(quarter[0][1].x > 40 && quarter[0][1].x < 60);
	assert.equal(drawnSoFar(sketch, 1).length, 2);
	assert.deepEqual(drawnSoFar(sketch, 0.99999).length, 2);
});

test("words: no doubles, plain letters, no word accepted for another, each has good sketches", () => {
	assert.equal(new Set(DRAWING_WORDS.map(({ word }) => word)).size, DRAWING_WORDS.length);
	for (const { word } of DRAWING_WORDS) {
		assert.match(word, /^[a-z]+([ -][a-z]+)*$/);
		for (const other of DRAWING_WORDS) if (other.word !== word) assert.notEqual(match(other.word, word), "right", `${other.word} for ${word}`);
		for (let i = 0; i < 4; i++) {
			const sketch = getSketch(word, i);
			assert.ok(sketch.length > 0, word);
			for (const [xs, ys] of sketch) {
				assert.equal(xs.length, ys.length);
				assert.ok([...xs, ...ys].every((n) => n >= 0 && n <= 255));
			}
		}
	}
});

test("a game's sketches are all different words, across the whole random range", () => {
	for (const random of [() => 0, () => 0.999999, Math.random]) {
		const picks = pickSketches(random);
		assert.equal(new Set(picks.map(({ word }) => word)).size, ROUNDS);
		for (const { word, sketch } of picks) assert.ok(getSketch(word, sketch).length > 0);
	}
});
