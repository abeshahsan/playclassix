import { BaseGame, BasePlayer } from "@/shared/types";

export type TicTacToeMark = "X" | "O";
export type TicTacToeCell = TicTacToeMark | null;

/** `score` on a player = rounds won in this room. */
export type TicTacToePlayer = BasePlayer;

export interface TicTacToeGameRoom extends BaseGame {
	players: TicTacToePlayer[];
	/** 9 cells, row by row. */
	board: TicTacToeCell[];
	/** X always moves first. Swaps every round so starting alternates. */
	xPlayerId: string;
	currentTurn: string;
	/** Set when a round ends with a winner; null on a draw or while playing. */
	winnerId: string | null;
	winLine: number[] | null;
	/** Cell of the most recent move this round; null at the start of a round. Optional: older rooms lack it. */
	lastMove?: number | null;
	draws: number;
	round: number;
	/** Goes up on every change. Clients keep the highest one they have seen. */
	version: number;
}

export interface TicTacToeCreateParams {
	gameId: string;
	hostId: string;
	hostUsername: string;
	hostAvatar: string;
}

export interface TicTacToeMoveParams {
	cell: number;
	/** Version the client saw when it moved; a mismatch means the move is stale. */
	version: number;
}

export type TicTacToeMoveErrorType =
	| "game_not_in_progress"
	| "not_a_player"
	| "not_your_turn"
	| "invalid_cell"
	| "cell_taken"
	| "stale_move";
