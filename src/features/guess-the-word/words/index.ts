// Server only: the lists are ~60 KB, and the answers must not reach the browser.
import { ALLOWED_GUESSES } from "./allowed";
import { ANSWERS } from "./answers";

const allowed = new Set(ALLOWED_GUESSES);

export const isAllowedGuess = (word: string) => allowed.has(word);

/** A random word to guess. `random` returns a number in [0, 1), like Math.random. */
export function pickAnswer(random: () => number = Math.random): string {
	return ANSWERS[Math.floor(random() * ANSWERS.length)];
}
