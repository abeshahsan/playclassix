/** Sketches in one game. */
export const ROUNDS = 5;
export const ROUND_MS = 45_000;
/** A guess sent in the last moment still counts if it arrives this late. */
export const LATE_GUESS_MS = 1_500;
/** The first letter shows after this long. */
export const HINT_MS = 30_000;
/** How long the sketch takes to draw itself. */
export const DRAWING_MS = 8_000;
/** The browser is sent the sketch only this far ahead of the pen, so nobody can look up how it ends. */
export const SKETCH_AHEAD_MS = 3_000;

/** Points fall evenly from the first to the last over the round. */
export const MAX_POINTS = 100;
export const MIN_POINTS = 20;

export const MAX_GUESS_LENGTH = 40;
/**
 * A few guesses can come in a row, after that one per interval. More than anyone types, and too few for a
 * script to try every word.
 */
export const GUESS_BURST = 4;
export const GUESS_INTERVAL_MS = 1_500;

export const GUESS_THE_DRAWING_GAME_KEY_PREFIX = "game:guess-the-drawing:";
/** Points from a player to their unfinished game, so starting again brings it back. */
export const GUESS_THE_DRAWING_CURRENT_KEY_PREFIX = "game:guess-the-drawing:current:";
export const GUESS_THE_DRAWING_STATS_KEY_PREFIX = "stats:guess-the-drawing:";

/** A game is kept a day after its last change. */
export const GUESS_THE_DRAWING_GAME_TTL = 60 * 60 * 24;
/** Stats are kept a year after the last finished game. */
export const GUESS_THE_DRAWING_STATS_TTL = 60 * 60 * 24 * 365;
