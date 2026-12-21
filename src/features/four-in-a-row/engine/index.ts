import { GameEngine, MoveResult } from "@/shared/types";
import {
	FourInARowCell,
	FourInARowCreateParams,
	FourInARowDisc,
	FourInARowGameRoom,
	FourInARowMoveErrorType,
	FourInARowMoveParams,
	FourInARowPlayer,
} from "@/features/four-in-a-row/types";
import { FOUR_IN_A_ROW_MAX_PLAYERS } from "./constants";

export const COLUMNS = 7;
export const ROWS = 6;
const CONNECT = 4;

export const cellAt = (row: number, column: number) => row * COLUMNS + column;
export const rowOf = (cell: number) => Math.floor(cell / COLUMNS);
export const columnOf = (cell: number) => cell % COLUMNS;

export function emptyBoard(): FourInARowCell[] {
	return Array(ROWS * COLUMNS).fill(null);
}

/** The row a disc dropped into `column` lands on, or -1 if the column is full. */
export function landingRow(board: FourInARowCell[], column: number): number {
	for (let row = ROWS - 1; row >= 0; row--) {
		if (board[cellAt(row, column)] === null) return row;
	}
	return -1;
}

// Across, down, and the two diagonals. Each is checked both ways from the new disc.
const DIRECTIONS: readonly [number, number][] = [
	[0, 1],
	[1, 0],
	[1, 1],
	[1, -1],
];

/**
 * The winning run through `cell`, ordered along the line, or null. A disc can only win through itself,
 * so checking around the latest disc is enough. If it completes runs in two directions, the first one found counts.
 */
export function findWinLine(board: FourInARowCell[], cell: number): number[] | null {
	const disc = board[cell];
	if (!disc) return null;
	const row = rowOf(cell);
	const column = columnOf(cell);

	for (const [dr, dc] of DIRECTIONS) {
		const run = [cell];
		for (const sign of [-1, 1]) {
			let r = row + dr * sign;
			let c = column + dc * sign;
			while (r >= 0 && r < ROWS && c >= 0 && c < COLUMNS && board[cellAt(r, c)] === disc) {
				if (sign < 0) run.unshift(cellAt(r, c));
				else run.push(cellAt(r, c));
				r += dr * sign;
				c += dc * sign;
			}
		}
		if (run.length >= CONNECT) return run;
	}
	return null;
}

export function discOf(game: FourInARowGameRoom, playerId: string): FourInARowDisc | null {
	if (!game.players.some((p) => p.id === playerId)) return null;
	return game.firstPlayerId === playerId ? "first" : "second";
}

function otherPlayerId(game: FourInARowGameRoom, playerId: string): string {
	return game.players.find((p) => p.id !== playerId)?.id ?? playerId;
}

function fail(type: FourInARowMoveErrorType): MoveResult<FourInARowGameRoom> {
	return { success: false, error: { type } };
}

function createGame(params: FourInARowCreateParams): FourInARowGameRoom {
	const host: FourInARowPlayer = {
		id: params.hostId,
		username: params.hostUsername,
		avatar: params.hostAvatar,
		score: 0,
	};

	return {
		gameId: params.gameId,
		hostId: params.hostId,
		players: [host],
		status: "waiting",
		createdAt: Date.now(),
		board: emptyBoard(),
		firstPlayerId: params.hostId,
		currentTurn: params.hostId,
		winnerId: null,
		winLine: null,
		lastMove: null,
		draws: 0,
		round: 1,
		version: 1,
	};
}

function canJoinGame(game: FourInARowGameRoom, playerId: string): boolean {
	if (game.players.some((p) => p.id === playerId)) return true;
	return game.players.length < FOUR_IN_A_ROW_MAX_PLAYERS;
}

function addPlayerToGame(
	game: FourInARowGameRoom,
	playerId: string,
	playerUsername: string,
	playerAvatar: string,
): FourInARowGameRoom {
	if (game.players.some((p) => p.id === playerId)) return game;
	if (game.players.length >= FOUR_IN_A_ROW_MAX_PLAYERS) return game;

	const players = [...game.players, { id: playerId, username: playerUsername, avatar: playerAvatar, score: 0 }];
	const full = players.length === FOUR_IN_A_ROW_MAX_PLAYERS;

	return {
		...game,
		players,
		status: full ? "in-progress" : game.status,
		version: game.version + 1,
	};
}

function processMove(
	game: FourInARowGameRoom,
	move: FourInARowMoveParams,
	playerId: string,
): MoveResult<FourInARowGameRoom> {
	if (game.status !== "in-progress") return fail("game_not_in_progress");
	const disc = discOf(game, playerId);
	if (!disc) return fail("not_a_player");
	if (move.version !== game.version) return fail("stale_move");
	if (game.currentTurn !== playerId) return fail("not_your_turn");
	if (!Number.isInteger(move.column) || move.column < 0 || move.column >= COLUMNS) return fail("invalid_column");
	const row = landingRow(game.board, move.column);
	if (row < 0) return fail("column_full");

	const cell = cellAt(row, move.column);
	const board = [...game.board];
	board[cell] = disc;

	const winLine = findWinLine(board, cell);
	const full = board.every((c) => c !== null);
	const next: FourInARowGameRoom = { ...game, board, lastMove: cell, version: game.version + 1 };

	if (winLine) {
		next.status = "completed";
		next.winnerId = playerId;
		next.winLine = winLine;
		next.players = game.players.map((p) => (p.id === playerId ? { ...p, score: p.score + 1 } : p));
	} else if (full) {
		next.status = "completed";
		next.draws = game.draws + 1;
	} else {
		next.currentTurn = otherPlayerId(game, playerId);
	}

	return { success: true, game: next };
}

/**
 * Starts the next round in the same room. The player who moved second now moves first.
 * `round` is the round the requester saw end; if a rematch already happened, nothing changes.
 */
function startRematch(
	game: FourInARowGameRoom,
	playerId: string,
	round: number,
): MoveResult<FourInARowGameRoom> {
	if (!game.players.some((p) => p.id === playerId)) return fail("not_a_player");
	if (round !== game.round) return { success: true, game };
	if (game.status !== "completed") return fail("game_not_in_progress");

	const firstPlayerId = otherPlayerId(game, game.firstPlayerId);

	return {
		success: true,
		game: {
			...game,
			status: "in-progress",
			board: emptyBoard(),
			firstPlayerId,
			currentTurn: firstPlayerId,
			winnerId: null,
			winLine: null,
			lastMove: null,
			round: game.round + 1,
			version: game.version + 1,
		},
	};
}

function isGameExpired(game: FourInARowGameRoom, ttlSeconds: number): boolean {
	return Date.now() > game.createdAt + ttlSeconds * 1000;
}

export const fourInARowEngine: GameEngine<FourInARowGameRoom, FourInARowCreateParams, FourInARowMoveParams> & {
	startRematch: typeof startRematch;
} = {
	createGame,
	canJoinGame,
	addPlayerToGame,
	processMove,
	startRematch,
	isGameExpired,
};
