import { Sketch } from "@/features/guess-the-drawing/types";

/** Width and height the whole sketch needs. */
export const sizeOf = (sketch: Sketch): [number, number] => [
	Math.max(1, ...sketch.flatMap(([xs]) => xs)),
	Math.max(1, ...sketch.flatMap(([, ys]) => ys)),
];

/** The first `part` of the sketch as a sketch of its own, for sending it piece by piece. */
export function sketchUpTo(sketch: Sketch, part: number): Sketch {
	if (part >= 1) return sketch;
	const round = (n: number) => Math.round(n * 10) / 10;
	return drawnSoFar(sketch, part).map((line) => [line.map(({ x }) => round(x)), line.map(({ y }) => round(y))]);
}

/**
 * The sketch as far as it has been drawn, `part` from 0 (blank) to 1 (all of it). The pen moves at an even
 * speed along the lines; the last line is cut where the pen is.
 */
export function drawnSoFar(sketch: Sketch, part: number): { x: number; y: number }[][] {
	const lines = sketch.map(([xs, ys]) => xs.map((x, i) => ({ x, y: ys[i] })));
	if (part >= 1) return lines;
	if (part <= 0) return [];

	const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);
	// Every line counts a little extra, so dots take a moment too.
	const START = 4;
	const total = lines.reduce((sum, line) => sum + START + line.reduce((d, p, i) => d + (i ? distance(line[i - 1], p) : 0), 0), 0);

	let left = total * part;
	const drawn: { x: number; y: number }[][] = [];
	for (const line of lines) {
		if (left <= 0) break;
		left -= START;
		const shown = [line[0]];
		drawn.push(shown);
		for (let i = 1; i < line.length && left > 0; i++) {
			const from = line[i - 1];
			const length = distance(from, line[i]);
			const reach = length > left ? left / length : 1;
			shown.push({ x: from.x + (line[i].x - from.x) * reach, y: from.y + (line[i].y - from.y) * reach });
			left -= length;
		}
	}
	return drawn;
}
