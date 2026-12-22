import { GameEngine, MoveResult } from "@/shared/types";
import {
	MemoryMatchCard,
	MemoryMatchCreateParams,
	MemoryMatchGameDifficulty,
	MemoryMatchGameRoom,
	MemoryMatchMoveErrorType,
	MemoryMatchMoveParams,
	MemoryMatchPlayer,
	MemoryMatchView,
} from "@/features/memory-match/types";
import { MEMORY_MATCH_CARD_SLUGS, MEMORY_MATCH_DIFFICULTY_CARD_COUNT, MEMORY_MATCH_MAX_PLAYERS } from "./constants";

function shuffleArray<T>(array: T[]): T[] {
	const shuffled = [...array];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
}

export function isDifficulty(value: unknown): value is MemoryMatchGameDifficulty {
	return typeof value === "string" && Object.hasOwn(MEMORY_MATCH_DIFFICULTY_CARD_COUNT, value);
}

export function generateMemoryMatchCards(difficulty: MemoryMatchGameDifficulty): MemoryMatchCard[] {
	const words = shuffleArray(MEMORY_MATCH_CARD_SLUGS).slice(0, MEMORY_MATCH_DIFFICULTY_CARD_COUNT[difficulty]);
	return shuffleArray([...words, ...words]).map((word, id) => ({ id, word, isFlipped: false, isMatched: false }));
}

function otherPlayerId(game: MemoryMatchGameRoom, playerId: string): string {
	return game.players.find((p) => p.id !== playerId)?.id ?? playerId;
}

function fail(type: MemoryMatchMoveErrorType): MoveResult<MemoryMatchGameRoom> {
	return { success: false, error: { type } };
}

/** The room as the players may see it: a card that is face down goes out without its picture. */
export function toView(game: MemoryMatchGameRoom): MemoryMatchView {
	return {
		...game,
		cards: game.cards.map((card) => (card.isFlipped || card.isMatched ? card : { ...card, word: null })),
	};
}

function createGame(params: MemoryMatchCreateParams): MemoryMatchGameRoom {
	const host: MemoryMatchPlayer = {
		id: params.hostId,
		username: params.hostUsername,
		avatar: params.hostAvatar,
		score: 0,
		wins: 0,
	};

	return {
		gameId: params.gameId,
		hostId: params.hostId,
		players: [host],
		status: "waiting",
		createdAt: Date.now(),
		difficulty: params.difficulty,
		cards: generateMemoryMatchCards(params.difficulty),
		firstPlayerId: params.hostId,
		currentTurn: params.hostId,
		moves: 0,
		lastPair: null,
		draws: 0,
		round: 1,
		version: 1,
	};
}

function canJoinGame(game: MemoryMatchGameRoom, playerId: string): boolean {
	if (game.players.some((p) => p.id === playerId)) return true;
	return game.players.length < MEMORY_MATCH_MAX_PLAYERS;
}

function addPlayerToGame(
	game: MemoryMatchGameRoom,
	playerId: string,
	playerUsername: string,
	playerAvatar: string,
): MemoryMatchGameRoom {
	if (!canJoinGame(game, playerId) || game.players.some((p) => p.id === playerId)) return game;

	const players = [
		...game.players,
		{ id: playerId, username: playerUsername, avatar: playerAvatar, score: 0, wins: 0 },
	];
	const full = players.length === MEMORY_MATCH_MAX_PLAYERS;

	return { ...game, players, status: full ? "in-progress" : game.status, version: game.version + 1 };
}

/** Turns one card over. The second card of a turn decides: a pair stays open and the player goes on, else the turn passes. */
function processMove(
	game: MemoryMatchGameRoom,
	move: MemoryMatchMoveParams,
	playerId: string,
): MoveResult<MemoryMatchGameRoom> {
	if (!game.players.some((p) => p.id === playerId)) return fail("not_a_player");
	if (game.status !== "in-progress") return fail("game_not_in_progress");
	if (move.version !== game.version) return fail("stale_move");
	if (game.currentTurn !== playerId) return fail("not_your_turn");
	if (!Number.isInteger(move.cardId) || !game.cards[move.cardId]) return fail("invalid_card");
	const second = game.cards[move.cardId];
	if (second.isFlipped || second.isMatched) return fail("card_open");

	const next: MemoryMatchGameRoom = { ...game, lastPair: null, version: game.version + 1 };
	const first = game.cards.find((c) => c.isFlipped && !c.isMatched);

	if (!first) {
		next.cards = game.cards.map((c) => (c.id === second.id ? { ...c, isFlipped: true } : c));
		return { success: true, game: next };
	}

	const matched = first.word === second.word;
	next.moves = game.moves + 1;
	next.lastPair = { cards: [first.id, second.id], words: [first.word, second.word], matched };
	next.cards = game.cards.map((c) =>
		c.id === first.id || c.id === second.id ? { ...c, isFlipped: matched, isMatched: matched } : c,
	);

	if (!matched) {
		next.currentTurn = otherPlayerId(game, playerId);
		return { success: true, game: next };
	}

	next.players = game.players.map((p) => (p.id === playerId ? { ...p, score: p.score + 1 } : p));
	if (next.cards.every((c) => c.isMatched)) {
		next.status = "completed";
		const winner = winnerOf(next.players);
		if (winner) next.players = next.players.map((p) => (p.id === winner.id ? { ...p, wins: p.wins + 1 } : p));
		else next.draws = game.draws + 1;
	}
	return { success: true, game: next };
}

/** The player with more pairs, or null when both have the same. */
export function winnerOf(players: MemoryMatchPlayer[]): MemoryMatchPlayer | null {
	const [a, b] = players;
	if (!a || !b || a.score === b.score) return null;
	return a.score > b.score ? a : b;
}

/**
 * Starts the next round in the same room with new cards. The player who went second starts.
 * `round` is the round the requester saw end; if a rematch already happened, nothing changes.
 */
function startRematch(game: MemoryMatchGameRoom, playerId: string, round: number): MoveResult<MemoryMatchGameRoom> {
	if (!game.players.some((p) => p.id === playerId)) return fail("not_a_player");
	if (round !== game.round) return { success: true, game };
	if (game.status !== "completed") return fail("game_not_in_progress");

	const firstPlayerId = otherPlayerId(game, game.firstPlayerId);
	return {
		success: true,
		game: {
			...game,
			status: "in-progress",
			players: game.players.map((p) => ({ ...p, score: 0 })),
			cards: generateMemoryMatchCards(game.difficulty),
			firstPlayerId,
			currentTurn: firstPlayerId,
			moves: 0,
			lastPair: null,
			round: game.round + 1,
			version: game.version + 1,
		},
	};
}

function isGameExpired(game: MemoryMatchGameRoom, ttlSeconds: number): boolean {
	return Date.now() > game.createdAt + ttlSeconds * 1000;
}

export const memoryMatchEngine: GameEngine<MemoryMatchGameRoom, MemoryMatchCreateParams, MemoryMatchMoveParams> & {
	startRematch: typeof startRematch;
} = {
	createGame,
	canJoinGame,
	addPlayerToGame,
	processMove,
	startRematch,
	isGameExpired,
};
