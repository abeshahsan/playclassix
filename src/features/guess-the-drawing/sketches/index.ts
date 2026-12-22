// Server only: the words must not reach the browser, and the sketches are ~400 KB.
import { Sketch } from "@/features/guess-the-drawing/types";
import { ROUNDS } from "@/features/guess-the-drawing/engine/constants";
import { guessForms } from "@/features/guess-the-drawing/engine/matching";
import data from "./sketches.json";
import { DRAWING_WORDS } from "./words";

const sketches = data as unknown as Record<string, Sketch[]>;
const byWord = new Map(DRAWING_WORDS.map((entry) => [entry.word, entry]));
const knownForms = new Set(DRAWING_WORDS.flatMap(({ word, aliases = [] }) => [word, ...aliases].flatMap(guessForms)));

/** The word and its other accepted names. */
export const acceptedNames = (word: string): string[] => [word, ...(byWord.get(word)?.aliases ?? [])];

/** Whether a guess names something the game could draw: "mouse" for a house is wrong, not a near miss. */
export const isDrawingWord = (guess: string) => guessForms(guess).some((form) => knownForms.has(form));

/** Falls back to the word's first sketch, in case the set was rebuilt while a game was on. */
export const getSketch = (word: string, index: number): Sketch => sketches[word]?.[index] ?? sketches[word]?.[0] ?? [];

/** Different random words for one game, each with one of its sketches. `random` is like Math.random. */
export function pickSketches(random: () => number = Math.random): { word: string; sketch: number }[] {
	const words = DRAWING_WORDS.map(({ word }) => word);
	return Array.from({ length: ROUNDS }, () => {
		const [word] = words.splice(Math.floor(random() * words.length), 1);
		return { word, sketch: Math.floor(random() * sketches[word].length) };
	});
}
