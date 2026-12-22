// Run: npx tsx --test src/features/chess/engine/engine.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { automaticEnd, canOfferDraw, chessEngine as engine, claimableDraw, currentPlayerId, positionAfter } from "./index";
import { isLockedForGood } from "./position";
import { updateMessage } from "./publish";
import { ChessAction, ChessGameRoom } from "../types";

const A = "player-a"; // white in round 1
const B = "player-b";

function started(): ChessGameRoom {
	const game = engine.createGame({ gameId: "g1", hostId: A, hostUsername: "Ann", hostAvatar: "a.svg" });
	return engine.addPlayerToGame(game, B, "Ben", "b.svg");
}

const params = (game: ChessGameRoom, move: string) => ({
	from: move.slice(0, 2),
	to: move.slice(2, 4),
	promotion: move.slice(4) || undefined,
	round: game.round,
	ply: game.moves.length,
});

/** Plays "e2e4"-style moves through the engine. Fails the test on any rejected move. */
function play(game: ChessGameRoom, moves: string | string[]): ChessGameRoom {
	for (const move of typeof moves === "string" ? moves.split(/\s+/) : moves) {
		const result = engine.processMove(game, params(game, move), currentPlayerId(game));
		assert.ok(result.success, `${move} rejected: ${!result.success && result.error.type}`);
		game = result.game;
	}
	return game;
}

/** Normal chess notation to "e2e4" style. */
function fromSan(sans: string): string[] {
	const chess = new Chess();
	return sans.split(/\s+/).map((san) => chess.move(san).lan);
}

function moveError(game: ChessGameRoom, move: string, playerId = currentPlayerId(game), change = {}) {
	const result = engine.processMove(game, { ...params(game, move), ...change }, playerId);
	return result.success ? null : result.error.type;
}

function act(game: ChessGameRoom, action: ChessAction, playerId: string): ChessGameRoom {
	const result = engine.processAction(game, action, game.round, playerId);
	assert.ok(result.success, `${action} rejected: ${!result.success && result.error.type}`);
	return result.game;
}

function actError(game: ChessGameRoom, action: ChessAction, playerId: string, round = game.round) {
	const result = engine.processAction(game, action, round, playerId);
	return result.success ? null : result.error.type;
}

const score = (game: ChessGameRoom, id: string) => game.players.find((p) => p.id === id)!.score;
const SHUFFLE = "g1f3 g8f6 f3g1 f6g8"; // back to the same position every four plies

test("room: host is white, waits for a second player, third is refused", () => {
	const waiting = engine.createGame({ gameId: "g1", hostId: A, hostUsername: "Ann", hostAvatar: "a.svg" });
	assert.equal(waiting.status, "waiting");
	assert.equal(moveError(waiting, "e2e4"), "game_not_in_progress");
	assert.equal(actError(waiting, "resign", A), "game_not_in_progress");
	const game = started();
	assert.equal(currentPlayerId(game), A);
	assert.equal(engine.addPlayerToGame(game, A, "Ann", "a.svg"), game);
	assert.equal(engine.canJoinGame(game, "player-c"), false);
	assert.equal(engine.addPlayerToGame(game, "player-c", "Cid", "c.svg"), game);
	assert.equal(positionAfter([]).legalMoves.length, 20);
});

test("refuses out-of-turn, outsider, stale and nonsense moves", () => {
	const game = play(started(), "e2e4");
	assert.equal(moveError(game, "d2d4", A), "not_your_turn");
	assert.equal(moveError(game, "e7e5", "player-c"), "not_a_player");
	assert.equal(moveError(game, "e7e5", B, { ply: 0 }), "stale_move");
	assert.equal(moveError(game, "e7e5", B, { ply: 2 }), "stale_move");
	assert.equal(moveError(game, "e7e5", B, { round: 2 }), "stale_move");
	for (const bad of ["e2e4", "e7e4", "e8e7", "e7e7", "a1a9", "zzzz", "", "e7", "--", "e7e5q", "e7e5k"])
		assert.equal(moveError(game, bad), "illegal_move", bad);
});

test("a move is not made stale by a draw offer", () => {
	const game = play(started(), "e2e4");
	const move = params(game, "e7e5");
	const offered = act(game, "offer-draw", A);
	assert.notEqual(offered.version, game.version);
	assert.ok(engine.processMove(offered, move, B).success);
});

test("fool's mate: checkmate ends the round and scores", () => {
	const game = play(started(), "f2f3 e7e5 g2g4 d8h4");
	assert.equal(game.status, "completed");
	assert.equal(game.endReason, "checkmate");
	assert.equal(game.winnerId, B);
	assert.equal(score(game, B), 1);
	assert.equal(score(game, A), 0);
	assert.equal(moveError(game, "e2e4", A), "game_not_in_progress");
	for (const action of ["resign", "offer-draw", "claim-draw"] as const)
		assert.equal(actError(game, action, A), "game_not_in_progress");
});

test("check must be answered, and a pinned piece can't leave its line", () => {
	const checked = play(started(), fromSan("e4 e5 Qh5 Nc6 Qxf7+"));
	assert.equal(checked.status, "in-progress");
	assert.ok(positionAfter(checked.moves).check);
	assert.deepEqual(positionAfter(checked.moves).legalMoves, [{ from: "e8", to: "f7" }]);
	assert.equal(moveError(checked, "a7a6"), "illegal_move");
	const pinned = play(started(), fromSan("e4 e5 Nf3 d6 Bb5+ Nc6 a3"));
	assert.equal(moveError(pinned, "c6d4"), "illegal_move");
});

test("castling: both sides, and every way it is refused", () => {
	const short = play(started(), fromSan("e4 e5 Nf3 Nc6 Bc4 Bc5"));
	const castled = positionAfter(play(short, "e1g1").moves);
	assert.deepEqual(castled.board[62], { type: "k", color: "white" });
	assert.deepEqual(castled.board[61], { type: "r", color: "white" });
	assert.equal(castled.board[63], null);

	const long = positionAfter(play(started(), fromSan("d4 d5 Nc3 Nc6 Bf4 Bf5 Qd2 Qd7 O-O-O O-O-O")).moves);
	assert.deepEqual([long.board[58]?.type, long.board[59]?.type, long.board[2]?.type, long.board[3]?.type], ["k", "r", "k", "r"]);

	assert.equal(moveError(started(), "e1g1"), "illegal_move"); // pieces in between
	// King moved and came back; rook moved and came back.
	assert.equal(moveError(play(short, "e1e2 a7a6 e2e1 a6a5"), "e1g1"), "illegal_move");
	assert.equal(moveError(play(short, "h1g1 a7a6 g1h1 a6a5"), "e1g1"), "illegal_move");
	// Through check (Ba6 covers f1), then out of check.
	assert.equal(moveError(play(started(), fromSan("e4 b6 Nf3 Ba6 Bd3 e6 Bc4 d5 Bb5+ c6 Bxc6+ Nxc6 a3 h6")), "e1g1"), "illegal_move");
	assert.equal(moveError(play(started(), fromSan("e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Bb4+")), "e1g1"), "illegal_move");
	// Rook captured on its home square: no castling with what's left.
	assert.ok(!positionAfter(fromSan("g3 b6 Bg2 h5 Bxa8")).fen.split(" ")[2].includes("q"));
});

test("en passant: only right after the two-square step, and the pawn disappears", () => {
	const ready = play(started(), "e2e4 a7a6 e4e5 d7d5");
	const taken = positionAfter(play(ready, "e5d6").moves);
	assert.equal(taken.board[27], null); // d5
	assert.deepEqual(taken.board[19], { type: "p", color: "white" }); // d6
	assert.equal(moveError(play(ready, "h2h3 h7h6"), "e5d6"), "illegal_move");
});

test("promotion: a piece must be chosen; only queen, rook, bishop or knight", () => {
	const ready = play(started(), "a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5");
	assert.equal(moveError(ready, "a7b8"), "promotion_required");
	for (const bad of ["k", "p", "Q", "qq", "x"]) assert.equal(moveError(ready, `a7b8${bad}`), "illegal_move", bad);
	for (const piece of ["q", "r", "b", "n"]) {
		const next = play(ready, `a7b8${piece}`);
		assert.deepEqual(positionAfter(next.moves).board[1], { type: piece, color: "white" });
		assert.equal(next.moves.at(-1), `a7b8${piece}`);
	}
});

test("captured pieces: en passant counts, a promoted pawn counts as what it became", () => {
	const enPassant = positionAfter("e2e4 a7a6 e4e5 d7d5 e5d6 e7d6".split(" "));
	assert.deepEqual(enPassant.captured, { white: ["p"], black: ["p"] });
	const promoted = positionAfter("a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5 a7b8q a8b8".split(" "));
	assert.deepEqual(promoted.captured, { white: ["p", "p", "n"], black: ["q"] });
	assert.deepEqual(positionAfter([]).captured, { white: [], black: [] });
});

test("moves are written in standard notation", () => {
	const sans = "e4 d5 exd5 Nf6 Bb5+ c6 dxc6 a6 cxb7+ axb5 bxa8=Q Nfd7 Nf3 e5 O-O".split(" ");
	assert.deepEqual(positionAfter(fromSan(sans.join(" "))).notation, sans);
	assert.equal(positionAfter(fromSan("f3 e5 g4 Qh4#")).notation.at(-1), "Qh4#");
});

test("stalemate is a draw", () => {
	const game = play(started(), fromSan("e3 a5 Qh5 Ra6 Qxa5 h5 h4 Rah6 Qxc7 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6 Qe6"));
	assert.equal(game.endReason, "stalemate");
	assert.equal(game.winnerId, null);
	assert.equal(game.draws, 1);
});

test("three repetitions: play goes on, either player may claim, only while the position stands", () => {
	const twice = play(started(), SHUFFLE);
	assert.equal(actError(twice, "claim-draw", A), "cannot_claim");
	const thrice = play(twice, SHUFFLE);
	assert.equal(thrice.status, "in-progress");
	for (const player of [A, B]) {
		const drawn = act(thrice, "claim-draw", player);
		assert.equal(drawn.endReason, "threefold-repetition");
		assert.equal(drawn.draws, 1);
	}
	assert.equal(actError(thrice, "claim-draw", "player-c"), "not_a_player");
	assert.equal(actError(play(thrice, "e2e4"), "claim-draw", B), "cannot_claim");
});

test("five repetitions end the game by themselves", () => {
	const four = play(started(), Array(3).fill(SHUFFLE).join(" "));
	assert.equal(positionAfter(four.moves).repetitions, 4);
	assert.equal(four.status, "in-progress");
	assert.equal(play(four, SHUFFLE).endReason, "fivefold-repetition");
});

test("repetition counts castling rights and real en passant captures, and nothing else", () => {
	// The king steps out and back: same picture, but castling is gone, so it is a new position.
	const base = fromSan("e4 e5");
	const kings = "e1e2 e8e7 e2e1 e7e8".split(" ");
	assert.equal(positionAfter([...base, ...kings]).repetitions, 1);
	assert.equal(positionAfter([...base, ...kings, ...kings]).repetitions, 2);
	// exd6 is possible the first time only.
	const enPassant = fromSan("e4 a6 e5 d5");
	const knights = "g1f3 g8f6 f3g1 f6g8".split(" ");
	assert.equal(positionAfter([...enPassant, ...knights]).repetitions, 1);
});

test("a pinned pawn's impossible en passant doesn't hide a repetition", () => {
	// White king e1, pawn e5; black queen e7 pins the pawn once the e-file is open. Then ...d7d5.
	const setup = fromSan("e4 e6 e5 Qe7 Nc3 f6 Nf3 fxe5 Nxe5 Nc6 Nxc6 bxc6 f4 e5 fxe5 g6 a3 d5");
	const at = positionAfter(setup);
	const shuffle = "c3b1 g8f6 b1c3 f6g8".split(" ");
	const pinned = !at.legalMoves.some((m) => m.from === "e5" && m.to === "d6");
	assert.ok(pinned, "e5 is pinned, so exd6 is not legal");
	assert.equal(positionAfter([...setup, ...shuffle, ...shuffle]).repetitions, 3);
});

test("jumping between games and back in time gives the same positions as a fresh replay", () => {
	const one = fromSan("e4 e5 Nf3 Nc6 Bb5 a6 O-O");
	const two = "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8".split(" ");
	const fresh = (moves: string[]) => {
		positionAfter(["a2a3"]); // a different game, so the next call starts over
		return positionAfter(moves);
	};
	const expected = [one, two].map((game) => game.map((_, n) => fresh(game.slice(0, n + 1))));
	for (const n of [0, 1, 2, 6, 5, 3, 3, 4, 6]) {
		assert.deepEqual(positionAfter(one.slice(0, n + 1)), expected[0][n]);
		assert.deepEqual(positionAfter(two.slice(0, n + 1)), expected[1][n]);
		assert.deepEqual(positionAfter(two.slice(0, n)), n ? expected[1][n - 1] : fresh([]));
	}
});

/** Same numbers every run. */
function seeded(seed: number) {
	return () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
}

/** An open position, then `plies` moves without captures, pawn moves or repetitions, found by a seeded walk. */
function quietGame(plies: number): { opening: string[]; quiet: string[] } {
	const opening = fromSan("e4 e5 d3 d6 a3 a6 h3 h6");
	for (let seed = 1; seed < 500; seed++) {
		const random = seeded(seed);
		const chess = new Chess();
		for (const move of opening) chess.move(move);
		const seen = new Set<string>();
		const quiet: string[] = [];
		while (quiet.length < plies) {
			const options = chess.moves({ verbose: true }).filter((m) => {
				if (m.piece === "p" || m.captured || seen.has(m.after.split(" ", 4).join(" "))) return false;
				const next = new Chess(m.after);
				return !next.isCheck() && !next.isStalemate();
			});
			if (!options.length) break;
			const move = options[Math.floor(random() * options.length)];
			seen.add(move.after.split(" ", 4).join(" "));
			chess.move(move);
			quiet.push(move.lan);
		}
		if (quiet.length === plies) return { opening, quiet };
	}
	throw new Error("no quiet game found");
}

/** White captures whenever it can, black plays anything, until black has only its king left. */
function loneKingGame(): string[] {
	for (let seed = 1; seed < 500; seed++) {
		const random = seeded(seed);
		const chess = new Chess();
		while (!chess.isGameOver()) {
			const all = chess.moves({ verbose: true });
			const captures = all.filter((m) => m.captured);
			const options =
				chess.turn() === "w" ? (captures.length ? captures : all)
				: captures.length < all.length ? all.filter((m) => !m.captured)
				: all;
			chess.move(options[Math.floor(random() * options.length)]);
			const black = chess.board().flat().filter((p) => p?.color === "b");
			if (black.length === 1 && !chess.isGameOver()) return chess.history({ verbose: true }).map((m) => m.lan);
		}
	}
	throw new Error("no lone king game found");
}

test("fifty quiet moves can be claimed, seventy-five end the game", () => {
	const { opening, quiet } = quietGame(150);
	const at = (n: number): ChessGameRoom => ({ ...started(), moves: [...opening, ...quiet.slice(0, n)] });
	assert.equal(actError(at(99), "claim-draw", A), "cannot_claim");
	assert.equal(act(at(100), "claim-draw", A).endReason, "fifty-moves");
	assert.equal(play(at(148), [quiet[148]]).status, "in-progress");
	const ended = play(at(149), [quiet[149]]);
	assert.equal(ended.endReason, "seventy-five-moves");
	assert.equal(ended.winnerId, null);
});

test("mate on the board beats every draw rule", () => {
	const mate = positionAfter(fromSan("f3 e5 g4 Qh4#"));
	assert.equal(automaticEnd({ ...mate, quietPlies: 150, repetitions: 5 }), "checkmate");
	assert.equal(claimableDraw({ ...mate, repetitions: 3 }), "threefold-repetition");
});

test("draw offers: accept, decline, lapse, cross, and no nagging", () => {
	const game = play(started(), "e2e4 e7e5");
	const offered = act(game, "offer-draw", A);
	assert.equal(offered.drawOffer, A);
	assert.equal(actError(offered, "accept-draw", A), "no_draw_offer"); // not your own
	assert.equal(actError(offered, "decline-draw", A), "no_draw_offer");
	assert.equal(actError(offered, "offer-draw", A), "already_offered");
	assert.equal(actError(game, "accept-draw", B), "no_draw_offer");

	assert.equal(act(offered, "accept-draw", B).endReason, "agreement");
	assert.equal(act(offered, "offer-draw", B).endReason, "agreement"); // both offered

	const declined = act(offered, "decline-draw", B);
	assert.equal(declined.drawOffer, null);
	assert.equal(canOfferDraw(declined, A), false);
	assert.equal(actError(declined, "offer-draw", A), "offer_too_soon");
	assert.equal(canOfferDraw(declined, B), true);

	const own = play(offered, "g1f3");
	assert.equal(own.drawOffer, A, "still open after the offerer's own move");
	const lapsed = play(own, "b8c6");
	assert.equal(lapsed.drawOffer, null, "the opponent moved instead of answering");
	assert.equal(actError(lapsed, "accept-draw", B), "no_draw_offer");
	assert.equal(canOfferDraw(lapsed, A), true);
});

test("resigning loses, on either turn; against a lone king it is a draw", () => {
	const game = play(started(), "e2e4");
	assert.equal(act(game, "resign", A).winnerId, B);
	assert.equal(act(game, "resign", B).winnerId, A);
	assert.equal(actError(game, "resign", A, 2), "stale_round");
	assert.equal(actError(game, "resign", "player-c"), "not_a_player");

	const lone: ChessGameRoom = { ...started(), moves: loneKingGame() };
	const drawn = act(lone, "resign", A);
	assert.deepEqual([drawn.winnerId, drawn.endReason, drawn.draws], [null, "resignation-lone-king", 1]);
	assert.equal(act(lone, "resign", B).winnerId, A);
});

test("rematch keeps the colours and the score, clears the round; asking twice does nothing", () => {
	const ended = play(act(play(started(), "e2e4"), "offer-draw", A), "f7f6 d2d4 g7g5 d1h5");
	assert.equal(ended.winnerId, A);
	const result = engine.startRematch(ended, B, 1);
	assert.ok(result.success);
	const next = result.game;
	assert.equal(currentPlayerId(next), A);
	assert.equal(next.whitePlayerId, A);
	assert.deepEqual([next.round, next.moves, next.endReason, next.winnerId, next.drawOffer], [2, [], null, null, null]);
	assert.deepEqual(next.drawOfferedAt, { white: null, black: null });
	assert.equal(score(next, A), 1);
	const again = engine.startRematch(next, A, 1);
	assert.ok(again.success && again.game === next);
	assert.equal(engine.startRematch(play(next, "e2e4"), A, 2).success, false);
	assert.equal(engine.startRematch(ended, "player-c", 1).success, false);
});

/** Whether a pawn move, a capture or a mate can ever come up, found by trying every position the kings can reach. */
function canStillHappen(fen: string): boolean {
	const seen = new Set<string>();
	const todo = [fen];
	for (let next = todo.pop(); next; next = todo.pop()) {
		const key = next.split(" ", 2).join(" ");
		if (seen.has(key)) continue;
		seen.add(key);
		const chess = new Chess(next);
		if (chess.isCheckmate()) return true;
		for (const move of chess.moves({ verbose: true })) {
			if (move.piece === "p" || move.captured) return true;
			todo.push(move.after);
		}
	}
	return false;
}

const lockedIn = (fen: string) =>
	isLockedForGood(new Chess(fen).board().flat().map((p) => p && { type: p.type, color: p.color === "w" ? "white" : "black" }));

test("locked pawns with nothing but kings: a dead position", () => {
	const wall = "4k3/8/8/p1p1p1p1/P1P1P1P1/8/8/4K3 w - - 0 1";
	assert.equal(lockedIn(wall), !canStillHappen(wall));
	const closed = "4k3/8/1p1p1p1p/pPpPpPpP/P1P1P1P1/8/8/4K3 w - - 0 1";
	assert.equal(lockedIn(closed), true);
	assert.equal(canStillHappen(closed), false);
	// One more piece, or one free pawn, and play goes on.
	assert.equal(lockedIn(closed.replace("4K3", "3BK3")), false);
	assert.equal(lockedIn("4k3/8/1p1p1p2/pPpPpPp1/P1P1P1P1/8/7P/4K3 w - - 0 1"), false);
	assert.equal(lockedIn("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"), false);
});

test("locked positions: the shortcut never says dead when something can still happen", () => {
	const random = seeded(3);
	const found = { dead: 0, alive: 0, missed: 0 };
	for (let n = 0; n < 60000 && found.dead < 25; n++) {
		// Locked pairs on most files, at random heights; kings anywhere on their own side.
		const cells: string[] = Array(64).fill("");
		const height = 2 + Math.floor(random() * 3);
		for (let file = 0; file < 8; file++) {
			if (random() < 0.08) continue;
			const row = Math.min(5, Math.max(1, height + Math.floor(random() * 2)));
			cells[row * 8 + file] = "p";
			cells[(row + 1) * 8 + file] = "P";
		}
		const free = (from: number, to: number) => {
			const list = cells.map((c, i) => i).filter((i) => !cells[i] && i >= from && i < to);
			return list[Math.floor(random() * list.length)];
		};
		cells[free(0, 16)] = "k";
		cells[free(48, 64)] = "K";
		const rows = Array.from({ length: 8 }, (_, r) => cells.slice(r * 8, r * 8 + 8).map((c) => c || "1").join("").replace(/1+/g, (ones) => String(ones.length)));
		const fen = `${rows.join("/")} w - - 0 1`;
		if (new Chess(fen.replace(" w ", " b ")).isCheck() && new Chess(fen).isCheck()) continue;
		const dead = lockedIn(fen);
		if (!dead && n % 40) continue; // brute force is slow: all the dead ones, a sample of the rest
		const alive = canStillHappen(fen);
		assert.ok(!(dead && alive), `called dead, but play is possible: ${fen}`);
		found[dead ? "dead" : alive ? "alive" : "missed"]++;
	}
	assert.ok(found.dead >= 10 && found.alive >= 10, JSON.stringify(found));
});

test("the input room is never changed, and a corrupt move list is refused", () => {
	const game = play(started(), "e2e4 e7e5");
	const before = JSON.stringify(game);
	play(game, "g1f3");
	act(game, "offer-draw", A);
	act(game, "resign", B);
	assert.equal(JSON.stringify(game), before);
	assert.throws(() => positionAfter(["e2e5"]));
	assert.throws(() => positionAfter(["e2e4", "e7e5", "e4e5"]));
	assert.equal(positionAfter(["e2e4", "e7e5"]).legalMoves.length, 29);
});

test("a room too big for a live message sends only its version", () => {
	const game = started();
	assert.ok("game" in updateMessage({ ...game, moves: Array(600).fill("e7e8q") }));
	assert.deepEqual(updateMessage({ ...game, moves: Array(2000).fill("e7e8q") }), { version: game.version });
});

// The engine reads a private list in chess.js (see legalMovesIn); if an update changes it, this fails.
test("legal moves, check, mate and stalemate are the ones chess.js gives", () => {
	let seed = 5;
	const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
	const promotions = new Set<string>();
	for (let round = 0; round < 5; round++) {
		const chess = new Chess();
		const moves: string[] = [];
		for (;;) {
			const position = positionAfter(moves);
			const expected = chess.moves({ verbose: true });
			assert.equal(
				position.legalMoves.map(({ from, to, promotion = "" }) => from + to + promotion).join(" "),
				expected.map((move) => move.lan).join(" "),
			);
			assert.deepEqual(
				[position.check, position.checkmate, position.stalemate],
				[chess.isCheck(), chess.isCheckmate(), chess.isStalemate()],
			);
			for (const move of expected) if (move.promotion) promotions.add(move.promotion);
			if (!expected.length || moves.length === 150) break;
			// Pawn moves twice as likely, so that some get through to the last rank.
			const pawns = expected.filter((move) => move.piece === "p");
			const from = pawns.length && random() < 0.5 ? pawns : expected;
			moves.push(chess.move(from[Math.floor(random() * from.length)]).lan);
		}
	}
	assert.equal(promotions.size, 4);
});

// Published move counts (chessprogramming.org/Perft_Results): one wrong rule anywhere changes them.
const PERFT: [string, string, number, number][] = [
	["start", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 4, 197281],
	["castling, pins, en passant", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 3, 97862],
	["en passant pins", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 4, 43238],
	["promotions", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 3, 9467],
	["position 5", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 3, 62379],
	["position 6", "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", 3, 89890],
];
for (const [name, fen, depth, count] of PERFT)
	test(`move generator, ${name}: ${count} positions at depth ${depth}`, () => {
		assert.equal(new Chess(fen).perft(depth), count);
	});
