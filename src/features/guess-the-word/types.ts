/** How one letter of a guess compares with the hidden word. */
export type LetterMark = "correct" | "present" | "absent";

/** One submitted guess and its marks, letter by letter. */
export interface GuessRow {
	word: string;
	marks: LetterMark[];
}

export type GuessTheWordStatus = "in-progress" | "won" | "lost";

/** A game as stored on the server. The answer never leaves the server while the game is on. */
export interface GuessTheWordGame {
	gameId: string;
	/** The only player; comes from the `uid` cookie. */
	playerId: string;
	answer: string;
	guesses: GuessRow[];
	status: GuessTheWordStatus;
	/** Goes up on every change. A guess carries the version it was made on (stale = rejected). */
	version: number;
	createdAt: number;
}

/** What the browser gets: the game without the answer, which is filled in only once the game is over. */
export interface GuessTheWordView {
	gameId: string;
	guesses: GuessRow[];
	status: GuessTheWordStatus;
	version: number;
	answer: string | null;
}

/** One player's record across all their games. */
export interface GuessTheWordStats {
	played: number;
	won: number;
	currentStreak: number;
	maxStreak: number;
	/** Games won in 1, 2, … 6 guesses. */
	distribution: number[];
}

/** Every reply from the game's API. Stats come along once the game is over, else null. */
export interface GuessTheWordReply {
	game: GuessTheWordView;
	stats: GuessTheWordStats | null;
}

export interface GuessTheWordGuessParams {
	guess: string;
	/** Version the browser saw when it guessed. */
	version: number;
}

export type GuessTheWordErrorType = "not_your_game" | "game_over" | "stale_guess" | "invalid_guess" | "not_a_word";
