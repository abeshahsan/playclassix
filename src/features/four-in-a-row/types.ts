import { BaseGame, BasePlayer } from "@/shared/types";

/** "first" = the player who moves first this round; "second" = the other one. */
export type FourInARowDisc = "first" | "second";
export type FourInARowCell = FourInARowDisc | null;

/** `score` on a player = rounds won in this room. */
export type FourInARowPlayer = BasePlayer;

export interface FourInARowGameRoom extends BaseGame {
	players: FourInARowPlayer[];
	/** 42 cells, row by row from the top: index = row * 7 + column. */
	board: FourInARowCell[];
	/** Plays the "first" discs and moves first. Swaps every round so starting alternates. */
	firstPlayerId: string;
	currentTurn: string;
	/** Set when a round ends with a winner; null on a draw or while playing. */
	winnerId: string | null;
	/** The winning run, in order along the line (4 or more cells); null otherwise. */
	winLine: number[] | null;
	/** Cell of the most recent disc this round; null at the start of a round. */
	lastMove: number | null;
	draws: number;
	round: number;
	/** Goes up on every change. Clients keep the highest one they have seen. */
	version: number;
}

export interface FourInARowCreateParams {
	gameId: string;
	hostId: string;
	hostUsername: string;
	hostAvatar: string;
}

export interface FourInARowMoveParams {
	/** Column to drop into, 0–6 from the left. */
	column: number;
	/** Version the client saw when it moved; a mismatch means the move is stale. */
	version: number;
}

export type FourInARowMoveErrorType =
	| "game_not_in_progress"
	| "not_a_player"
	| "not_your_turn"
	| "invalid_column"
	| "column_full"
	| "stale_move";
