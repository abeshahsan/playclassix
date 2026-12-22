import { BaseGame, BasePlayer } from "@/shared/types";

export type ChessColor = "white" | "black";
export type ChessPieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type ChessPromotion = "q" | "r" | "b" | "n";

export interface ChessPiece {
	type: ChessPieceType;
	color: ChessColor;
}

/** `score` on a player = rounds won in this room. */
export type ChessPlayer = BasePlayer;

export type ChessEndReason =
	| "checkmate"
	| "resignation"
	// Draws the rules apply by themselves
	| "stalemate"
	| "dead-position"
	| "fivefold-repetition"
	| "seventy-five-moves"
	// Draws a player asks for
	| "agreement"
	| "threefold-repetition"
	| "fifty-moves"
	/** A player resigned, but the opponent has only a king and so can't win. */
	| "resignation-lone-king";

export interface ChessGameRoom extends BaseGame {
	players: ChessPlayer[];
	/**
	 * Every move of this round, as from + to + promotion ("e2e4", "e7e8q"). The only record of the position:
	 * board, turn, castling rights, repetitions and move counts all come from replaying it, so they can't disagree.
	 */
	moves: string[];
	/** Plays white and moves first, in every round: the host. */
	whitePlayerId: string;
	/** Set when a round ends with a winner; null on a draw or while playing. */
	winnerId: string | null;
	/** How the round ended; null while playing. */
	endReason: ChessEndReason | null;
	/** Player whose draw offer is open. It lapses when the opponent moves instead of answering. */
	drawOffer: string | null;
	/** How many moves each side had made when it last offered a draw; it must move again before the next offer. */
	drawOfferedAt: Record<ChessColor, number | null>;
	draws: number;
	round: number;
	/** Goes up on every change. Clients keep the highest one they have seen. */
	version: number;
}

export interface ChessCreateParams {
	gameId: string;
	hostId: string;
	hostUsername: string;
	hostAvatar: string;
}

/**
 * `round` and `ply` say which position the player was looking at. They are used instead of `version`,
 * because a draw offer changes the version but not the position, and must not make a move stale.
 */
export interface ChessMoveParams {
	from: string;
	to: string;
	/** Needed when a pawn reaches the last rank, refused otherwise. */
	promotion?: string;
	round: number;
	/** Number of moves already played this round. */
	ply: number;
}

export const CHESS_ACTIONS = ["resign", "offer-draw", "accept-draw", "decline-draw", "claim-draw"] as const;
export type ChessAction = (typeof CHESS_ACTIONS)[number];

export type ChessMoveErrorType =
	| "game_not_in_progress"
	| "not_a_player"
	| "stale_move"
	| "not_your_turn"
	| "illegal_move"
	| "promotion_required";

export type ChessActionErrorType =
	| "game_not_in_progress"
	| "not_a_player"
	| "stale_round"
	| "already_offered"
	| "offer_too_soon"
	| "no_draw_offer"
	| "cannot_claim";

/** Live message: the whole room, or only its version when the room is too big to send. */
export type ChessUpdate = { game: ChessGameRoom } | { version: number };
