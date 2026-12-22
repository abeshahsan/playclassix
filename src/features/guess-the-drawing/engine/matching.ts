// Comparing a typed guess with a word. Pure functions, no word list.

/** Only letters and digits, lower case, no accents, no leading article: "The T-Shirt " → "tshirt". */
export function normaliseGuess(text: string): string {
	return text
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.trim()
		.replace(/^(a|an|the)\s+/, "")
		.replace(/[^a-z0-9]/g, "");
}

/** The guess and what it could be the plural of: "cherries" → cherries, cherrie, cherri, cherry. */
export function guessForms(text: string): string[] {
	const word = normaliseGuess(text);
	const forms = [word];
	if (word.length > 3 && word.endsWith("s")) forms.push(word.slice(0, -1));
	if (word.length > 4 && word.endsWith("es")) forms.push(word.slice(0, -2));
	if (word.length > 4 && word.endsWith("ies")) forms.push(`${word.slice(0, -3)}y`);
	if (word.length > 4 && word.endsWith("ves")) forms.push(`${word.slice(0, -3)}f`, `${word.slice(0, -3)}fe`);
	return forms.filter(Boolean);
}

/** True if one letter added, left out, changed, or swapped with its neighbour turns `a` into `b`. */
export function isOneLetterOff(a: string, b: string): boolean {
	if (a === b || Math.abs(a.length - b.length) > 1) return false;
	let i = 0;
	while (i < a.length && a[i] === b[i]) i++;
	const restA = a.slice(i);
	const restB = b.slice(i);
	return (
		restA.slice(1) === restB.slice(1) ||
		restA.slice(1) === restB ||
		restA === restB.slice(1) ||
		(restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
	);
}

/** Below this, one letter off is usually just another word (cat, car). */
const CLOSE_MIN_LENGTH = 4;

export function matchGuess(guess: string, names: string[], isDrawingWord: (guess: string) => boolean): "right" | "close" | "wrong" {
	const forms = guessForms(guess);
	const nameForms = names.flatMap(guessForms);
	if (forms.some((form) => nameForms.includes(form))) return "right";
	if (isDrawingWord(guess)) return "wrong";
	const text = normaliseGuess(guess);
	const close = names.map(normaliseGuess).some((name) => name.length >= CLOSE_MIN_LENGTH && isOneLetterOff(text, name));
	return close ? "close" : "wrong";
}
