import { redisInstance } from "@/db/redis";
import { GuessTheDrawingGame, GuessTheDrawingStats } from "@/features/guess-the-drawing/types";
import {
	GUESS_THE_DRAWING_CURRENT_KEY_PREFIX,
	GUESS_THE_DRAWING_GAME_KEY_PREFIX,
	GUESS_THE_DRAWING_GAME_TTL,
	GUESS_THE_DRAWING_STATS_KEY_PREFIX,
	GUESS_THE_DRAWING_STATS_TTL,
} from "./constants";
import { emptyStats, guessTheDrawingEngine } from "./index";

const gameKey = (gameId: string) => `${GUESS_THE_DRAWING_GAME_KEY_PREFIX}${gameId}`;
const currentKey = (playerId: string) => `${GUESS_THE_DRAWING_CURRENT_KEY_PREFIX}${playerId}`;
const statsKey = (playerId: string) => `${GUESS_THE_DRAWING_STATS_KEY_PREFIX}${playerId}`;

/** Upstash returns parsed JSON; ioredis and the memory store return strings. */
function parse<T>(data: unknown): T | null {
	if (data === null || data === undefined) return null;
	return typeof data === "string" ? (JSON.parse(data) as T) : (data as T);
}

/** Saves a new game and makes it the player's current one. */
async function create(game: GuessTheDrawingGame): Promise<void> {
	await redisInstance.set(gameKey(game.gameId), JSON.stringify(game), GUESS_THE_DRAWING_GAME_TTL);
	await redisInstance.set(currentKey(game.playerId), game.gameId, GUESS_THE_DRAWING_GAME_TTL);
}

async function get(gameId: string): Promise<GuessTheDrawingGame | null> {
	return parse<GuessTheDrawingGame>(await redisInstance.get(gameKey(gameId)));
}

/** The player's most recent game, if it still exists. */
async function getCurrent(playerId: string): Promise<GuessTheDrawingGame | null> {
	const gameId = await redisInstance.get(currentKey(playerId));
	return typeof gameId === "string" && gameId ? get(gameId) : null;
}

export interface GameChange<R> {
	save: GuessTheDrawingGame | null;
	result: R;
}

// One player, so clashes come only from the same player in two tabs; a few tries are plenty.
const UPDATE_TRIES = 5;

/**
 * Reads the game, applies `change`, and saves only if nothing was saved in between (two guesses sent
 * at once); otherwise starts over on the newer game. Returns null if the game doesn't exist.
 */
async function update<R>(
	gameId: string,
	change: (game: GuessTheDrawingGame) => GameChange<R>,
): Promise<GameChange<R> | null> {
	for (let attempt = 0; attempt < UPDATE_TRIES; attempt++) {
		const game = await get(gameId);
		if (!game) return null;
		const outcome = change(game);
		if (!outcome.save) return outcome;
		// The stored text is JSON.stringify of a game, so stringifying what we read gives that text back.
		const saved = await redisInstance.setIfUnchanged(
			gameKey(gameId),
			JSON.stringify(game),
			JSON.stringify(outcome.save),
			GUESS_THE_DRAWING_GAME_TTL,
		);
		if (saved) {
			// Keep the "current game" pointer alive as long as the game.
			await redisInstance.expire(currentKey(game.playerId), GUESS_THE_DRAWING_GAME_TTL);
			return outcome;
		}
	}
	throw new Error(`game kept changing during an update (${UPDATE_TRIES} tries)`);
}

async function getStats(playerId: string): Promise<GuessTheDrawingStats> {
	return parse<GuessTheDrawingStats>(await redisInstance.get(statsKey(playerId))) ?? emptyStats();
}

/** Counts a finished game in the player's stats. Call once per game: from the request that ended it. */
async function addToStats(game: GuessTheDrawingGame): Promise<GuessTheDrawingStats> {
	const key = statsKey(game.playerId);
	for (let attempt = 0; attempt < UPDATE_TRIES; attempt++) {
		const stored = await redisInstance.get(key);
		const current = parse<GuessTheDrawingStats>(stored);
		const next = guessTheDrawingEngine.addResult(current ?? emptyStats(), game);
		if (!current) {
			// First finished game. Two games ending in the same instant for a brand-new player is the only clash, and harmless.
			await redisInstance.set(key, JSON.stringify(next), GUESS_THE_DRAWING_STATS_TTL);
			return next;
		}
		if (await redisInstance.setIfUnchanged(key, JSON.stringify(current), JSON.stringify(next), GUESS_THE_DRAWING_STATS_TTL)) {
			return next;
		}
	}
	throw new Error(`stats kept changing during an update (${UPDATE_TRIES} tries)`);
}

export const guessTheDrawingStorage = { create, get, getCurrent, update, getStats, addToStats };
