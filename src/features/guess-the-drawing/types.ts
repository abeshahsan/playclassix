/** One line of a sketch: its x and y coordinates, 0–255, y downwards. */
export type Stroke = [number[], number[]];
export type Sketch = Stroke[];

/** How a round ended. */
export type RoundOutcome = "guessed" | "skipped" | "timeout";

export interface WrongGuess {
	text: string;
	/** One letter off. */
	close: boolean;
}

/** One sketch of a game, as stored on the server. */
export interface DrawingRound {
	word: string;
	/** Which of the word's sketches. */
	sketch: number;
	/** Null until the round begins. */
	startedAt: number | null;
	wrongGuesses: WrongGuess[];
	/** Null while the round is on or hasn't begun. */
	outcome: RoundOutcome | null;
	points: number;
}

/** A game as stored on the server. A round's word never leaves the server while the round is on. */
export interface GuessTheDrawingGame {
	gameId: string;
	/** The only player; comes from the `uid` cookie. */
	playerId: string;
	rounds: DrawingRound[];
	/** Index of the round being played or just ended. */
	current: number;
	status: "in-progress" | "finished";
	/** Goes up on every change, so the browser can tell which of two replies is newer. */
	version: number;
	createdAt: number;
}

export interface RoundView {
	index: number;
	/** Only as much as is due; the rest follows while it's being drawn. */
	sketch: Sketch;
	/** The moment of the round that `sketch` reaches to. */
	sketchMs: number;
	/** Width and height of the whole sketch, so it keeps its place while it grows. */
	size: [number, number];
	/** Letters in each part of the word: "hot air balloon" is [3, 3, 7]. */
	letters: number[];
	/** Null until the hint is due. */
	firstLetter: string | null;
	/** On the server's clock, at the time of the reply. */
	elapsedMs: number;
	wrongGuesses: WrongGuess[];
	outcome: RoundOutcome | null;
	/** Null while the round is on. */
	word: string | null;
	points: number;
}

export interface RoundResult {
	word: string;
	sketch: Sketch;
	outcome: RoundOutcome;
	points: number;
}

/** What the browser gets: the current round without its word, and all the rounds once the game is over. */
export interface GuessTheDrawingView {
	gameId: string;
	status: GuessTheDrawingGame["status"];
	version: number;
	score: number;
	totalRounds: number;
	round: RoundView;
	/** All the sketches with their words, once the game is over; empty until then. */
	results: RoundResult[];
}

/** One player's record across all their games. */
export interface GuessTheDrawingStats {
	played: number;
	bestScore: number;
	totalScore: number;
	/** Sketches guessed, over all games. */
	guessed: number;
}

/** Every reply from the game's API. Stats come along once the game is over, else null. */
export interface GuessTheDrawingReply {
	game: GuessTheDrawingView;
	stats: GuessTheDrawingStats | null;
}

export type GuessTheDrawingErrorType =
	| "not_your_game"
	| "round_over"
	| "time_up"
	| "round_not_over"
	| "game_over"
	| "invalid_guess"
	| "already_tried"
	| "too_fast";
