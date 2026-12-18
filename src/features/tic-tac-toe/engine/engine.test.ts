// Run: npx tsx --test src/features/tic-tac-toe/engine/engine.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ticTacToeEngine as engine, findWinLine, WIN_LINES } from "./index";
import { TicTacToeGameRoom } from "../types";

const A = "player-a";
const B = "player-b";

function started(): TicTacToeGameRoom {
	const game = engine.createGame({ gameId: "g1", hostId: A, hostUsername: "Ann", hostAvatar: "a.svg" });
	return engine.addPlayerToGame(game, B, "Ben", "b.svg");
}

/** Plays cells in order, alternating from whoever's turn it is. Fails the test on any rejected move. */
function play(game: TicTacToeGameRoom, cells: number[]): TicTacToeGameRoom {
	for (const cell of cells) {
		const result = engine.processMove(game, { cell, version: game.version }, game.currentTurn);
		assert.ok(result.success, `move ${cell} rejected: ${!result.success && result.error.type}`);
		game = result.game;
	}
	return game;
}

function moveError(game: TicTacToeGameRoom, cell: number, playerId: string, version = game.version) {
	const result = engine.processMove(game, { cell, version }, playerId);
	return result.success ? null : result.error.type;
}

test("new room waits for a second player; host is X and moves first", () => {
	const game = engine.createGame({ gameId: "g1", hostId: A, hostUsername: "Ann", hostAvatar: "a.svg" });
	assert.equal(game.status, "waiting");
	assert.equal(game.xPlayerId, A);
	assert.equal(moveError(game, 0, A), "game_not_in_progress");

	const full = engine.addPlayerToGame(game, B, "Ben", "b.svg");
	assert.equal(full.status, "in-progress");
	assert.equal(full.currentTurn, A);
	assert.equal(full.lastMove, null);
	assert.equal(play(full, [4]).lastMove, 4);
	assert.ok(full.version > game.version);
});

test("joining is idempotent and a third player can't join", () => {
	const game = started();
	assert.equal(engine.addPlayerToGame(game, A, "Ann", "a.svg"), game);
	assert.equal(engine.canJoinGame(game, A), true);
	assert.equal(engine.canJoinGame(game, "player-c"), false);
	assert.equal(engine.addPlayerToGame(game, "player-c", "Cid", "c.svg").players.length, 2);
});

test("every one of the 8 lines wins", () => {
	for (const line of WIN_LINES) {
		const board = Array(9).fill(null);
		for (const i of line) board[i] = "O";
		assert.deepEqual(findWinLine(board), line);
	}
	assert.equal(findWinLine(Array(9).fill(null)), null);
});

test("X wins a row: round ends, winner scored, line kept", () => {
	// X: 0,1,2  O: 3,4
	const game = play(started(), [0, 3, 1, 4, 2]);
	assert.equal(game.status, "completed");
	assert.equal(game.winnerId, A);
	assert.deepEqual(game.winLine, [0, 1, 2]);
	assert.equal(game.lastMove, 2);
	assert.equal(game.players.find((p) => p.id === A)!.score, 1);
	assert.equal(game.players.find((p) => p.id === B)!.score, 0);
	assert.equal(moveError(game, 5, B), "game_not_in_progress");
});

test("win on the last empty square counts as a win, not a draw", () => {
	// X: 0,1,4,5,8 (diagonal 0-4-8 on the 9th move)  O: 2,3,6,7
	const game = play(started(), [0, 2, 1, 3, 4, 6, 5, 7, 8]);
	assert.equal(game.status, "completed");
	assert.equal(game.winnerId, A);
	assert.equal(game.draws, 0);
});

test("full board with no line is a draw", () => {
	// X O X / X O O / O X X
	const game = play(started(), [0, 1, 2, 4, 3, 5, 7, 6, 8]);
	assert.equal(game.status, "completed");
	assert.equal(game.winnerId, null);
	assert.equal(game.winLine, null);
	assert.equal(game.draws, 1);
});

test("rejects out-of-turn, taken, out-of-range, stale and outsider moves", () => {
	const game = play(started(), [4]);
	assert.equal(moveError(game, 0, A), "not_your_turn");
	assert.equal(moveError(game, 4, B), "cell_taken");
	assert.equal(moveError(game, 9, B), "invalid_cell");
	assert.equal(moveError(game, -1, B), "invalid_cell");
	assert.equal(moveError(game, 1.5, B), "invalid_cell");
	assert.equal(moveError(game, 0, B, game.version - 1), "stale_move");
	assert.equal(moveError(game, 0, "player-c"), "not_a_player");
});

test("engine never mutates the input game", () => {
	const game = started();
	const snapshot = JSON.stringify(game);
	play(game, [0, 3, 1, 4, 2]);
	engine.startRematch(play(game, [0, 3, 1, 4, 2]), A, 1);
	assert.equal(JSON.stringify(game), snapshot);
});

test("rematch swaps X, keeps scores, and a second request for the same round does nothing", () => {
	const ended = play(started(), [0, 3, 1, 4, 2]);
	assert.equal(engine.startRematch(play(started(), [0]), A, 1).success, false);

	const result = engine.startRematch(ended, B, ended.round);
	assert.ok(result.success);
	const next = result.game;
	assert.equal(next.status, "in-progress");
	assert.equal(next.round, 2);
	assert.equal(next.xPlayerId, B);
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
