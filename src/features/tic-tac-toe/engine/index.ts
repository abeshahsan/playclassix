import { GameEngine, MoveResult } from "@/shared/types";
import {
	TicTacToeCell,
	TicTacToeCreateParams,
	TicTacToeGameRoom,
	TicTacToeMark,
	TicTacToeMoveErrorType,
	TicTacToeMoveParams,
	TicTacToePlayer,
} from "@/features/tic-tac-toe/types";
import { TIC_TAC_TOE_MAX_PLAYERS } from "./constants";

export const WIN_LINES: readonly number[][] = [
	[0, 1, 2],
	[3, 4, 5],
	[6, 7, 8],
	[0, 3, 6],
	[1, 4, 7],
	[2, 5, 8],
	[0, 4, 8],
	[2, 4, 6],
];

export function emptyBoard(): TicTacToeCell[] {
	return Array(9).fill(null);
}

export function findWinLine(board: TicTacToeCell[]): number[] | null {
	for (const line of WIN_LINES) {
		const [a, b, c] = line;
		if (board[a] && board[a] === board[b] && board[a] === board[c]) return line;
	}
	return null;
}

export function markOf(game: TicTacToeGameRoom, playerId: string): TicTacToeMark | null {
	if (!game.players.some((p) => p.id === playerId)) return null;
	return game.xPlayerId === playerId ? "X" : "O";
}

function otherPlayerId(game: TicTacToeGameRoom, playerId: string): string {
	return game.players.find((p) => p.id !== playerId)?.id ?? playerId;
}

function fail(type: TicTacToeMoveErrorType): MoveResult<TicTacToeGameRoom> {
	return { success: false, error: { type } };
}

function createGame(params: TicTacToeCreateParams): TicTacToeGameRoom {
	const host: TicTacToePlayer = {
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
		xPlayerId: params.hostId,
		currentTurn: params.hostId,
		winnerId: null,
		winLine: null,
		lastMove: null,
		draws: 0,
		round: 1,
		version: 1,
	};
}

function canJoinGame(game: TicTacToeGameRoom, playerId: string): boolean {
	if (game.players.some((p) => p.id === playerId)) return true;
	return game.players.length < TIC_TAC_TOE_MAX_PLAYERS;
}

function addPlayerToGame(
	game: TicTacToeGameRoom,
	playerId: string,
	playerUsername: string,
	playerAvatar: string,
): TicTacToeGameRoom {
	if (game.players.some((p) => p.id === playerId)) return game;
	if (game.players.length >= TIC_TAC_TOE_MAX_PLAYERS) return game;

	const players = [...game.players, { id: playerId, username: playerUsername, avatar: playerAvatar, score: 0 }];
	const full = players.length === TIC_TAC_TOE_MAX_PLAYERS;

	return {
		...game,
		players,
		status: full ? "in-progress" : game.status,
		version: game.version + 1,
	};
}

function processMove(
	game: TicTacToeGameRoom,
	move: TicTacToeMoveParams,
	playerId: string,
): MoveResult<TicTacToeGameRoom> {
	if (game.status !== "in-progress") return fail("game_not_in_progress");
	const mark = markOf(game, playerId);
	if (!mark) return fail("not_a_player");
	if (move.version !== game.version) return fail("stale_move");
	if (game.currentTurn !== playerId) return fail("not_your_turn");
	if (!Number.isInteger(move.cell) || move.cell < 0 || move.cell > 8) return fail("invalid_cell");
	if (game.board[move.cell] !== null) return fail("cell_taken");

	const board = [...game.board];
	board[move.cell] = mark;

	const winLine = findWinLine(board);
	const full = board.every((c) => c !== null);
	const next: TicTacToeGameRoom = { ...game, board, lastMove: move.cell, version: game.version + 1 };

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
 * Starts the next round in the same room. The player who was O becomes X and moves first.
 * `round` is the round the requester saw end; if a rematch already happened, nothing changes.
 */
function startRematch(
	game: TicTacToeGameRoom,
	playerId: string,
	round: number,
): MoveResult<TicTacToeGameRoom> {
	if (!game.players.some((p) => p.id === playerId)) return fail("not_a_player");
	if (round !== game.round) return { success: true, game };
	if (game.status !== "completed") return fail("game_not_in_progress");

	const xPlayerId = otherPlayerId(game, game.xPlayerId);

	return {
		success: true,
		game: {
			...game,
			status: "in-progress",
			board: emptyBoard(),
			xPlayerId,
			currentTurn: xPlayerId,
			winnerId: null,
			winLine: null,
			lastMove: null,
			round: game.round + 1,
			version: game.version + 1,
		},
	};
}

function isGameExpired(game: TicTacToeGameRoom, ttlSeconds: number): boolean {
	return Date.now() > game.createdAt + ttlSeconds * 1000;
}

export const ticTacToeEngine: GameEngine<TicTacToeGameRoom, TicTacToeCreateParams, TicTacToeMoveParams> & {
	startRematch: typeof startRematch;
} = {
	createGame,
	canJoinGame,
	addPlayerToGame,
	processMove,
	startRematch,
	isGameExpired,
};
