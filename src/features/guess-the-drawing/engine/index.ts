import {
	DrawingRound,
	GuessTheDrawingErrorType,
	GuessTheDrawingGame,
	GuessTheDrawingStats,
	GuessTheDrawingView,
	RoundOutcome,
	Sketch,
} from "@/features/guess-the-drawing/types";
import {
	DRAWING_MS,
	GUESS_BURST,
	GUESS_INTERVAL_MS,
	HINT_MS,
	LATE_GUESS_MS,
	MAX_GUESS_LENGTH,
	MAX_POINTS,
	MIN_POINTS,
	ROUND_MS,
	SKETCH_AHEAD_MS,
} from "./constants";
import { matchGuess, normaliseGuess } from "./matching";
import { sizeOf, sketchUpTo } from "./replay";

// Pure rules: no words, no sketches, no clock. The server passes them in.

/** What the rules need to know about the words. */
export interface WordBook {
	acceptedNames: (word: string) => string[];
	isDrawingWord: (guess: string) => boolean;
}

/** `game` is set when there is something to save, which can be so on a rejected action too (time ran out). */
export interface ActionResult {
	game: GuessTheDrawingGame | null;
	error: GuessTheDrawingErrorType | null;
}

const reject = (error: GuessTheDrawingErrorType, game: GuessTheDrawingGame | null = null): ActionResult => ({ game, error });
const accept = (game: GuessTheDrawingGame): ActionResult => ({ game, error: null });

const elapsedIn = (round: DrawingRound, now: number) => Math.max(0, now - (round.startedAt ?? now));

export function pointsAfter(elapsedMs: number): number {
	const part = Math.min(1, Math.max(0, elapsedMs / ROUND_MS));
	return Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * part);
}

export const scoreOf = (game: GuessTheDrawingGame) => game.rounds.reduce((sum, round) => sum + round.points, 0);

function createGame(params: {
	gameId: string;
	playerId: string;
	picks: { word: string; sketch: number }[];
	now: number;
}): GuessTheDrawingGame {
	return {
		gameId: params.gameId,
		playerId: params.playerId,
		rounds: params.picks.map(({ word, sketch }, i) => ({
			word,
			sketch,
			startedAt: i === 0 ? params.now : null,
			wrongGuesses: [],
			outcome: null,
			points: 0,
		})),
		current: 0,
		status: "in-progress",
		version: 1,
		createdAt: params.now,
	};
}

function changeRound(game: GuessTheDrawingGame, change: Partial<DrawingRound>): GuessTheDrawingGame {
	const rounds = game.rounds.map((round, i) => (i === game.current ? { ...round, ...change } : round));
	return { ...game, rounds, version: game.version + 1 };
}

/** Ends the current round; ending the last one ends the game. */
function endRound(game: GuessTheDrawingGame, outcome: RoundOutcome, points = 0): GuessTheDrawingGame {
	const ended = changeRound(game, { outcome, points });
	return { ...ended, status: game.current === game.rounds.length - 1 ? "finished" : "in-progress" };
}

/** Ends the round if its time ran out while nobody was looking (tab closed). Null if there's nothing to do. */
function settle(game: GuessTheDrawingGame, now: number): GuessTheDrawingGame | null {
	const round = game.rounds[game.current];
	return !round.outcome && elapsedIn(round, now) > ROUND_MS + LATE_GUESS_MS ? endRound(game, "timeout") : null;
}

function guess(
	game: GuessTheDrawingGame,
	params: { round: number; guess: string; playerId: string; now: number },
	words: WordBook,
): ActionResult {
	if (game.playerId !== params.playerId) return reject("not_your_game");
	const round = game.rounds[game.current];
	if (params.round !== game.current || round.outcome) return reject("round_over");
	const late = settle(game, params.now);
	if (late) return reject("time_up", late);

	const text = params.guess.trim().replace(/\s+/g, " ");
	if (text.length > MAX_GUESS_LENGTH) return reject("invalid_guess");
	const plain = normaliseGuess(text);
	if (!plain) return reject("invalid_guess");
	if (round.wrongGuesses.some((wrong) => normaliseGuess(wrong.text) === plain)) return reject("already_tried");
	// Before the word is compared: a guess too many isn't answered at all.
	const allowed = GUESS_BURST + Math.floor(elapsedIn(round, params.now) / GUESS_INTERVAL_MS);
	if (round.wrongGuesses.length >= allowed) return reject("too_fast");

	const match = matchGuess(text, words.acceptedNames(round.word), words.isDrawingWord);
	if (match === "right") return accept(endRound(game, "guessed", pointsAfter(elapsedIn(round, params.now))));

	return accept(changeRound(game, { wrongGuesses: [...round.wrongGuesses, { text, close: match === "close" }] }));
}

/**
 * Gives up on the sketch. With `timeUp` it's the browser's timer that asks, not the player: if that timer is
 * wrong (the device's clock was changed), the round goes on and the reply sets the timer right.
 */
function skip(
	game: GuessTheDrawingGame,
	params: { round: number; playerId: string; now: number; timeUp?: boolean },
): ActionResult {
	if (game.playerId !== params.playerId) return reject("not_your_game");
	const round = game.rounds[game.current];
	if (params.round !== game.current || round.outcome) return reject("round_over");
	const ranOut = elapsedIn(round, params.now) >= ROUND_MS;
	if (params.timeUp && !ranOut) return { game: null, error: null };
	return accept(endRound(game, ranOut ? "timeout" : "skipped"));
}

/** Starts the round after `round`. */
function next(game: GuessTheDrawingGame, params: { round: number; playerId: string; now: number }): ActionResult {
	if (game.playerId !== params.playerId) return reject("not_your_game");
	if (game.status === "finished") return reject("game_over");
	if (params.round !== game.current) return reject("round_over");
	// Time may have run out unseen; then the player sees that round's word first.
	if (!game.rounds[game.current].outcome) return reject("round_not_over", settle(game, params.now));
	return accept(changeRound({ ...game, current: game.current + 1 }, { startedAt: params.now }));
}

/** The game as the browser may see it: the current round's word, and all of its sketch, only once they're due. */
function toView(game: GuessTheDrawingGame, sketchOf: (round: DrawingRound) => Sketch, now: number): GuessTheDrawingView {
	const round = game.rounds[game.current];
	const elapsedMs = Math.min(ROUND_MS, elapsedIn(round, now));
	const sketch = sketchOf(round);
	const sketchMs = round.outcome ? DRAWING_MS : Math.min(DRAWING_MS, elapsedMs + SKETCH_AHEAD_MS);
	return {
		gameId: game.gameId,
		status: game.status,
		version: game.version,
		score: scoreOf(game),
		totalRounds: game.rounds.length,
		round: {
			index: game.current,
			sketch: sketchUpTo(sketch, sketchMs / DRAWING_MS),
			sketchMs,
			size: sizeOf(sketch),
			letters: round.word.split(/[^a-z]+/).map((part) => part.length),
			firstLetter: round.outcome || elapsedMs >= HINT_MS ? round.word[0] : null,
			elapsedMs,
			wrongGuesses: round.wrongGuesses,
			outcome: round.outcome,
			word: round.outcome ? round.word : null,
			points: round.points,
		},
		results:
			game.status === "finished" ?
				game.rounds.flatMap((round) =>
					round.outcome ? [{ word: round.word, sketch: sketchOf(round), outcome: round.outcome, points: round.points }] : [],
				)
			:	[],
	};
}

export const emptyStats = (): GuessTheDrawingStats => ({ played: 0, bestScore: 0, totalScore: 0, guessed: 0 });

/** Stats after one more finished game. */
function addResult(stats: GuessTheDrawingStats, game: GuessTheDrawingGame): GuessTheDrawingStats {
	if (game.status !== "finished") return stats;
	const score = scoreOf(game);
	return {
		played: stats.played + 1,
		bestScore: Math.max(stats.bestScore, score),
		totalScore: stats.totalScore + score,
		guessed: stats.guessed + game.rounds.filter((round) => round.outcome === "guessed").length,
	};
}

export const guessTheDrawingEngine = { createGame, settle, guess, skip, next, toView, addResult };
