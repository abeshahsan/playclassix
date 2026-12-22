import { BaseGame, BasePlayer } from "@/shared/types";

export type MemoryMatchGameDifficulty = "easy" | "medium" | "hard";

/** `score` = pairs found this round. */
export interface MemoryMatchPlayer extends BasePlayer {
	/** Rounds won in this room. */
	wins: number;
}

export interface MemoryMatchCard {
	id: number;
	word: string;
	isFlipped: boolean;
	isMatched: boolean;
}

/** The two cards turned over last. Both players get to see them, also when they didn't match and are face down again. */
export interface MemoryMatchPair {
	cards: [number, number];
	words: [string, string];
	matched: boolean;
}

/** A room as stored on the server, with every card's picture. Never send it out as is; see `toView`. */
export interface MemoryMatchGameRoom extends BaseGame {
	players: MemoryMatchPlayer[];
	difficulty: MemoryMatchGameDifficulty;
	cards: MemoryMatchCard[];
	/** Who starts this round. Swaps every round. */
	firstPlayerId: string;
	currentTurn: string;
	moves: number;
	/** Set by the second card of a turn; null after any other change. */
	lastPair: MemoryMatchPair | null;
	/** Rounds that ended in a draw. */
	draws: number;
	round: number;
	/** Goes up on every change. Clients keep the highest one they have seen. */
	version: number;
}

/** A card as the browser gets it: `word` is null while the card is face down. */
export interface MemoryMatchCardView extends Omit<MemoryMatchCard, "word"> {
	word: string | null;
}

/** What the browser gets: the room without the pictures of the cards that are face down. */
export interface MemoryMatchView extends Omit<MemoryMatchGameRoom, "cards"> {
	cards: MemoryMatchCardView[];
}

export interface MemoryMatchCreateParams {
	gameId: string;
	hostId: string;
	hostUsername: string;
	hostAvatar: string;
	difficulty: MemoryMatchGameDifficulty;
}

export interface MemoryMatchMoveParams {
	cardId: number;
	/** Version the client saw when it moved; a mismatch means the move is stale. */
	version: number;
}

export type MemoryMatchMoveErrorType =
	| "game_not_in_progress"
	| "not_a_player"
	| "not_your_turn"
	| "invalid_card"
	| "card_open"
	| "stale_move";
