// Run: npx tsx --test src/features/four-in-a-row/engine/engine.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { fourInARowEngine as engine, cellAt, emptyBoard, findWinLine, landingRow, COLUMNS, ROWS } from "./index";
import { FourInARowCell, FourInARowGameRoom } from "../types";

const A = "player-a";
const B = "player-b";

function started(): FourInARowGameRoom {
	const game = engine.createGame({ gameId: "g1", hostId: A, hostUsername: "Ann", hostAvatar: "a.svg" });
	return engine.addPlayerToGame(game, B, "Ben", "b.svg");
}

/** Drops into columns in order, alternating from whoever's turn it is. Fails the test on any rejected move. */
function play(game: FourInARowGameRoom, columns: number[]): FourInARowGameRoom {
	for (const column of columns) {
		const result = engine.processMove(game, { column, version: game.version }, game.currentTurn);
		assert.ok(result.success, `drop in ${column} rejected: ${!result.success && result.error.type}`);
		game = result.game;
	}
	return game;
}

function moveError(game: FourInARowGameRoom, column: number, playerId: string, version = game.version) {
	const result = engine.processMove(game, { column, version }, playerId);
	return result.success ? null : result.error.type;
}

const BOTTOM = ROWS - 1;

test("new room waits for a second player; host moves first", () => {
	const game = engine.createGame({ gameId: "g1", hostId: A, hostUsername: "Ann", hostAvatar: "a.svg" });
	assert.equal(game.status, "waiting");
	assert.equal(game.firstPlayerId, A);
	assert.equal(game.board.length, 42);
	assert.equal(moveError(game, 0, A), "game_not_in_progress");

	const full = engine.addPlayerToGame(game, B, "Ben", "b.svg");
	assert.equal(full.status, "in-progress");
	assert.equal(full.currentTurn, A);
	assert.equal(full.lastMove, null);
	assert.ok(full.version > game.version);
});

test("joining is idempotent and a third player can't join", () => {
	const game = started();
	assert.equal(engine.addPlayerToGame(game, A, "Ann", "a.svg"), game);
	assert.equal(engine.canJoinGame(game, A), true);
	assert.equal(engine.canJoinGame(game, "player-c"), false);
	assert.equal(engine.addPlayerToGame(game, "player-c", "Cid", "c.svg").players.length, 2);
});

test("discs stack from the bottom of the column", () => {
	const game = play(started(), [3, 3, 3]);
	assert.equal(game.board[cellAt(BOTTOM, 3)], "first");
	assert.equal(game.board[cellAt(BOTTOM - 1, 3)], "second");
	assert.equal(game.board[cellAt(BOTTOM - 2, 3)], "first");
	assert.equal(game.lastMove, cellAt(BOTTOM - 2, 3));
	assert.equal(landingRow(game.board, 3), BOTTOM - 3);
	assert.equal(landingRow(game.board, 0), BOTTOM);
});

test("a full column is refused", () => {
	const game = play(started(), [0, 0, 0, 0, 0, 0]);
	assert.equal(landingRow(game.board, 0), -1);
	assert.equal(moveError(game, 0, game.currentTurn), "column_full");
});

test("four across wins: round ends, winner scored, run kept in order", () => {
	// Ann: bottom row 0..3, Ben stacks on top of 0..2
	const game = play(started(), [0, 0, 1, 1, 2, 2, 3]);
	assert.equal(game.status, "completed");
	assert.equal(game.winnerId, A);
	assert.deepEqual(game.winLine, [0, 1, 2, 3].map((c) => cellAt(BOTTOM, c)));
	assert.equal(game.players.find((p) => p.id === A)!.score, 1);
	assert.equal(game.players.find((p) => p.id === B)!.score, 0);
	assert.equal(moveError(game, 5, B), "game_not_in_progress");
});

test("four down wins", () => {
	const game = play(started(), [6, 5, 6, 5, 6, 5, 6]);
	assert.equal(game.winnerId, A);
	assert.deepEqual(game.winLine, [BOTTOM - 3, BOTTOM - 2, BOTTOM - 1, BOTTOM].map((r) => cellAt(r, 6)));
});

test("both diagonals win, including a disc that completes the middle of the run", () => {
	const fill = (cells: [number, number][]) => {
		const board: FourInARowCell[] = emptyBoard();
		for (const [r, c] of cells) board[cellAt(r, c)] = "second";
		return board;
	};
	// Rising to the right: (5,0) (4,1) (3,2) (2,3); check from a middle disc.
	const up = fill([[5, 0], [4, 1], [3, 2], [2, 3]]);
	assert.deepEqual(findWinLine(up, cellAt(4, 1)), [cellAt(2, 3), cellAt(3, 2), cellAt(4, 1), cellAt(5, 0)]);
	// Falling to the right: (1,2) (2,3) (3,4) (4,5) (5,6): a run of five is kept whole.
	const down = fill([[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]);
	assert.equal(findWinLine(down, cellAt(3, 4))?.length, 5);
	// Three only, or broken by a gap at the edge: no win.
	assert.equal(findWinLine(fill([[5, 0], [4, 1], [3, 2]]), cellAt(5, 0)), null);
	assert.equal(findWinLine(fill([[5, 4], [5, 5], [5, 6], [4, 0]]), cellAt(5, 6)), null);
});

// Fills the board to this pattern (rows from the top; A = first, B = second), which has no four anywhere:
// AABBAAB / BBAABBA / AABBAAB / BBAABBA / AABBAAB / BBAABBA
const DRAW_ORDER = [2, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 6, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6];

test("full board with no four is a draw", () => {
	const before = play(started(), DRAW_ORDER.slice(0, -1));
	assert.equal(before.status, "in-progress");
	const game = play(before, DRAW_ORDER.slice(-1));
	assert.ok(game.board.every((c) => c !== null));
	assert.equal(game.status, "completed");
	assert.equal(game.winnerId, null);
	assert.equal(game.winLine, null);
	assert.equal(game.draws, 1);
});

test("a win on the last free cell counts as a win, not a draw", () => {
	const before = play(started(), DRAW_ORDER.slice(0, -1));
	// The last free cell is the top of column 6, and Ben (second) drops there. Give him 3–5 to its left;
	// column 2 of that row is already his, so the run is five long.
	const board = [...before.board];
	for (const column of [3, 4, 5]) board[cellAt(0, column)] = "second";
	const game = play({ ...before, board }, [6]);
	assert.equal(game.winnerId, B);
	assert.deepEqual(game.winLine, [2, 3, 4, 5, 6].map((c) => cellAt(0, c)));
	assert.equal(game.draws, 0);
});

test("rejects out-of-turn, out-of-range, stale and outsider moves", () => {
	const game = play(started(), [3]);
	assert.equal(moveError(game, 0, A), "not_your_turn");
	assert.equal(moveError(game, COLUMNS, B), "invalid_column");
	assert.equal(moveError(game, -1, B), "invalid_column");
	assert.equal(moveError(game, 1.5, B), "invalid_column");
	assert.equal(moveError(game, 0, B, game.version - 1), "stale_move");
	assert.equal(moveError(game, 0, "player-c"), "not_a_player");
});

test("engine never mutates the input game", () => {
	const game = started();
	const snapshot = JSON.stringify(game);
	const ended = play(game, [0, 0, 1, 1, 2, 2, 3]);
	engine.startRematch(ended, A, 1);
	assert.equal(JSON.stringify(game), snapshot);
});

test("rematch swaps who starts, keeps scores, and a second request for the same round does nothing", () => {
	const ended = play(started(), [0, 0, 1, 1, 2, 2, 3]);
	assert.equal(engine.startRematch(play(started(), [0]), A, 1).success, false);

	const result = engine.startRematch(ended, B, ended.round);
	assert.ok(result.success);
	const next = result.game;
	assert.equal(next.status, "in-progress");
	assert.equal(next.round, 2);
	assert.equal(next.firstPlayerId, B);
	assert.equal(next.currentTurn, B);
	assert.ok(next.board.every((c) => c === null));
	assert.equal(next.winnerId, null);
	assert.equal(next.lastMove, null);
	assert.equal(next.players.find((p) => p.id === A)!.score, 1);

	const again = engine.startRematch(next, A, ended.round);
	assert.ok(again.success);
	assert.equal(again.game, next);

	assert.equal(engine.startRematch(ended, "player-c", 1).success, false);
});
