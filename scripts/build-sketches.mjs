/**
 * Guess the Drawing – sketch set builder
 * ======================================
 * Builds src/features/guess-the-drawing/sketches/sketches.json from Google's Quick, Draw! dataset
 * (CC BY 4.0, see sketches/LICENSE.md): https://github.com/googlecreativelab/quickdraw-dataset
 *
 * For each word in sketches/words.ts it reads only the start of the category's "simplified" file (the full
 * files are 50–100 MB each), keeps the sketches the original game recognised, drops very short and messy
 * ones, and picks up to PER_WORD that look most like the others of that category, since odd ones are hard to
 * guess. Then REJECTED, a list made by eye from the contact sheets, removes the bad ones that got through.
 *
 * Run: node scripts/build-sketches.mjs <cache dir> [--sheets]
 *   The cache dir keeps the downloads. --sheets also writes contact sheets there, for looking over the picks.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DRAWING_WORDS } from "../src/features/guess-the-drawing/sketches/words.ts";

const cacheDir = process.argv[2];
if (!cacheDir) {
	console.error("Usage: node scripts/build-sketches.mjs <cache dir> [--sheets]");
	process.exit(1);
}
const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "features", "guess-the-drawing", "sketches");

const PER_WORD = 10;
const MIN_PER_WORD = 4;
const DOWNLOAD_BYTES = 600_000; // about 900 sketches
const DOWNLOADS_AT_ONCE = 8;

/** Quick, Draw! key ids of picks that were unclear, wrong, or gave the answer away in writing. */
const REJECTED = new Set([
	// airplane
	"5423574552674304",
	// ant
	"6350130129141760",
	// axe
	"6741697197244416", "4821726972084224",
	// backpack
	"5962993298833408", "4876738842591232", "6166224138403840", "4888249707266048",
	// bee
	"6678800521756672",
	// bird
	"6245515459035136",
	// bread
	"6402098776244224",
	// bridge
	"6316980497809408", "6334505772122112",
	// bus
	"5409569230553088",
	// cactus
	"6088438455468032",
	// camel
	"4945410286157824", "5357793802452992", "4652244525907968",
	// carrot
	"5593059477684224",
	// cat
	"6394433954119680",
	// church
	"5979901008019456", "4607656423587840",
	// clock
	"6463741409361920",
	// cloud
	"4614141392191488",
	// cow
	"6556374622273536",
	// crab
	"5621527850516480", "5949701905973248",
	// diamond
	"6623595260280832",
	// dog
	"5192025462800384", "5709029756108800", "5527456234602496",
	// dolphin
	"6183412530413568",
	// door
	"5784632383504384",
	// drums
	"4575852710854656", "5540135615594496", "4790462818811904",
	// elephant
	"5134666463969280", "5239917921697792", "6638385781276672", "5269761720057856", "5590009279152128",
	// fork
	"6337113891012608",
	// frog
	"6461272453283840", "6148655260106752", "6242146459844608", "6201959528792064", "5120550680657920",
	// guitar
	"5885540677189632",
	// horse
	"6346859276664832",
	// lightning
	"6120473475678208", "5554228829356032",
	// moon
	"6429957074976768", "6390462703206400", "6457626718109696",
	// mouse
	"6307670417997824", "6606049408712704", "6200392704589824",
	// mushroom
	"6248341094531072",
	// octopus
	"5512882789810176", "6625756547383296",
	// owl
	"4684609461682176", "5794629100240896",
	// palm tree
	"4945119235014656", "6719175676395520", "6050678747168768",
	// parachute
	"4998773979742208",
	// penguin
	"5617125353848832",
	// piano
	"5662631358627840", "5579748958797824",
	// pig
	"6401904961650688",
	// rabbit
	"6132871502757888",
	// sailboat
	"5139564471517184", "4562372066803712",
	// shark
	"4968364520767488",
	// sheep
	"5351885676478464", "5728893707223040", "6682371283746816",
	// smiley face
	"5137792776536064",
	// snake
	"4801799854751744",
	// snowflake
	"6719092394295296", "4805465051496448", "4833659095875584", "5949200581787648", "6085390303756288", "4926474094116864",
	// spider
	"4523357875732480",
	// sword
	"6692547336339456",
	// teapot
	"5613581905166336",
	// train
	"5847138166636544",
	// watermelon
	"4754861159612416",
	// whale
	"5399821986824192",
	// windmill
	"5067417342443520",
	// zebra
	"5480516021125120", "6186918217777152",
]);

async function download(category) {
	const file = path.join(cacheDir, `${category}.ndjson`);
	if (!fs.existsSync(file)) {
		const url = `https://storage.googleapis.com/quickdraw_dataset/full/simplified/${encodeURIComponent(category)}.ndjson`;
		const response = await fetch(url, { headers: { Range: `bytes=0-${DOWNLOAD_BYTES - 1}` } });
		if (!response.ok) throw new Error(`${category}: HTTP ${response.status}`);
		fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
	}
	// The last line is cut off by the range.
	return fs.readFileSync(file, "utf8").split("\n").slice(0, -1).map((line) => JSON.parse(line));
}

const GRID = 24;

/** The sketch as a small blurred picture (unit length), for comparing two sketches. */
function picture(strokes) {
	const cells = new Float32Array(GRID * GRID);
	const maxX = Math.max(...strokes.flatMap(([xs]) => xs));
	const maxY = Math.max(...strokes.flatMap(([, ys]) => ys));
	const dx = (255 - maxX) / 2;
	const dy = (255 - maxY) / 2;
	const ink = (x, y) => {
		const cx = Math.round(((x + dx) / 255) * (GRID - 1));
		const cy = Math.round(((y + dy) / 255) * (GRID - 1));
		for (let j = -1; j <= 1; j++)
			for (let i = -1; i <= 1; i++) {
				if (cx + i < 0 || cy + j < 0 || cx + i >= GRID || cy + j >= GRID) continue;
				const at = (cy + j) * GRID + cx + i;
				cells[at] = Math.max(cells[at], i || j ? 0.5 : 1);
			}
	};
	for (const [xs, ys] of strokes)
		for (let p = 0; p < xs.length; p++) {
			const [x0, y0] = p ? [xs[p - 1], ys[p - 1]] : [xs[p], ys[p]];
			const steps = Math.max(1, Math.ceil(Math.hypot(xs[p] - x0, ys[p] - y0) / 6));
			for (let s = 0; s <= steps; s++) ink(x0 + ((xs[p] - x0) * s) / steps, y0 + ((ys[p] - y0) * s) / steps);
		}
	const length = Math.hypot(...cells) || 1;
	return cells.map((c) => c / length);
}

function similarity(a, b) {
	let sum = 0;
	for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
	return sum;
}
const points = (strokes) => strokes.reduce((n, [xs]) => n + xs.length, 0);

function pick(sketches) {
	const usable = sketches.filter(({ recognized, drawing }) => {
		const n = points(drawing);
		return recognized && n >= 12 && n <= 160 && drawing.length <= 25;
	});
	// Very sparse sketches (the plainest third) are recognised by a model, less so by people.
	const plain = usable.map((s) => points(s.drawing)).sort((a, b) => a - b)[Math.floor(usable.length / 3)];
	const pool = usable.filter((s) => points(s.drawing) >= plain).slice(0, 400);
	const pictures = pool.map((s) => picture(s.drawing));
	// How typical a sketch is: how close its 12 nearest neighbours are.
	const ranked = pool
		.map((sketch, i) => {
			const near = pictures.map((p, j) => (j === i ? 0 : similarity(pictures[i], p))).sort((a, b) => b - a).slice(0, 12);
			return { sketch, picture: pictures[i], typical: near.reduce((a, b) => a + b, 0) };
		})
		.sort((a, b) => b.typical - a.typical);
	// From the most typical 60, take ones that differ from those already taken, so the set has some variety.
	const candidates = ranked.slice(0, 60);
	const picked = [candidates.shift()];
	while (picked.length < PER_WORD && candidates.length) {
		const closest = candidates.map((c) => Math.max(...picked.map((p) => similarity(c.picture, p.picture))));
		picked.push(...candidates.splice(closest.indexOf(Math.min(...closest)), 1));
	}
	// Taken out only now, so rejecting one doesn't change the others, which have been looked over.
	return picked.map(({ sketch }) => sketch).filter(({ key_id }) => !REJECTED.has(key_id));
}

fs.mkdirSync(cacheDir, { recursive: true });
const picks = new Map();
const queue = [...DRAWING_WORDS];
await Promise.all(
	Array.from({ length: DOWNLOADS_AT_ONCE }, async () => {
		for (let next = queue.shift(); next; next = queue.shift()) {
			picks.set(next.word, pick(await download(next.category ?? next.word)));
		}
	}),
);

const lines = DRAWING_WORDS.map(({ word }) => {
	const chosen = picks.get(word);
	if (chosen.length < MIN_PER_WORD) throw new Error(`${word}: only ${chosen.length} sketches`);
	return `${JSON.stringify(word)}:${JSON.stringify(chosen.map((s) => s.drawing))}`;
});
const out = path.join(OUT_DIR, "sketches.json");
fs.writeFileSync(out, `{\n${lines.join(",\n")}\n}\n`);
const total = [...picks.values()].reduce((n, chosen) => n + chosen.length, 0);
console.log(`${DRAWING_WORDS.length} words, ${total} sketches, ${Math.round(fs.statSync(out).size / 1024)} KB`);

if (process.argv.includes("--sheets")) {
	const { default: sharp } = await import("sharp");
	const CELL = 110;
	const ROWS = 14;
	for (let start = 0; start < DRAWING_WORDS.length; start += ROWS) {
		const rows = DRAWING_WORDS.slice(start, start + ROWS);
		const body = rows.map(({ word }, r) => {
			const cells = picks.get(word).map((s, c) => {
				const lines = s.drawing.map(([xs, ys]) => `<polyline points="${xs.map((x, i) => `${x},${ys[i]}`).join(" ")}"/>`).join("");
				return `<g transform="translate(${130 + c * CELL + 5},${r * CELL + 5}) scale(0.38)">${lines}</g>`;
			});
			return `<text x="5" y="${r * CELL + 55}" font-size="16" font-family="Arial">${word}</text>${cells.join("")}`;
		});
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${130 + PER_WORD * CELL}" height="${rows.length * CELL}"><rect width="100%" height="100%" fill="#fff"/><g fill="none" stroke="#000" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${body.join("").replaceAll("<text", '<text fill="#000" stroke="none"')}</g></svg>`;
		await sharp(Buffer.from(svg)).png().toFile(path.join(cacheDir, `sheet-${String(start / ROWS + 1).padStart(2, "0")}.png`));
	}
	fs.writeFileSync(path.join(cacheDir, "ids.json"), JSON.stringify(Object.fromEntries([...picks].map(([w, s]) => [w, s.map((x) => x.key_id)]))));
}
