export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;

export const GUESS_THE_WORD_GAME_KEY_PREFIX = "game:guess-the-word:";
/** Points from a player to their unfinished game, so starting again brings it back instead of a new word. */
export const GUESS_THE_WORD_CURRENT_KEY_PREFIX = "game:guess-the-word:current:";
/** By public player id. */
export const GUESS_THE_WORD_STATS_KEY_PREFIX = "stats-v2:guess-the-word:";
/**
 * By the raw `uid` cookie, as stats were saved until December 2026. Neither prefix may begin with the other, or a
 * made-up cookie could fetch another player's stats. Can go, with `adoptOldStats`, by the end of 2027.
 */
export const GUESS_THE_WORD_OLD_STATS_KEY_PREFIX = "stats:guess-the-word:";

/** A game is kept a day after its last guess: a one-player word game is often left open and finished later. */
export const GUESS_THE_WORD_GAME_TTL = 60 * 60 * 24;
/** Stats are kept a year after the last finished game. */
export const GUESS_THE_WORD_STATS_TTL = 60 * 60 * 24 * 365;
