import { redisInstance } from "@/db/redis";
import { GameStorage } from "@/shared/types";
import { MemoryMatchGameRoom } from "@/features/memory-match/types";
import { MEMORY_MATCH_GAME_KEY_PREFIX, MEMORY_MATCH_GAME_TTL } from "./constants";

const key = (gameId: string) => `${MEMORY_MATCH_GAME_KEY_PREFIX}${gameId}`;

async function save(game: MemoryMatchGameRoom): Promise<void> {
	// TTL restarts on every save, so a room in use stays alive.
	await redisInstance.set(key(game.gameId), JSON.stringify(game), MEMORY_MATCH_GAME_TTL);
}

async function get(gameId: string): Promise<MemoryMatchGameRoom | null> {
	const data = await redisInstance.get(key(gameId));
	if (!data) return null;
	// Upstash returns parsed JSON; ioredis and the memory store return strings.
	return typeof data === "string" ? JSON.parse(data) : (data as MemoryMatchGameRoom);
}

async function remove(gameId: string): Promise<void> {
	await redisInstance.del(key(gameId));
}

/** What a change wants: a room to save (or none), and anything the route needs afterwards. */
export interface RoomChange<R> {
	save: MemoryMatchGameRoom | null;
	result: R;
}

// Each try lets at least one of the writers through; one room has two players, so a handful of requests at once at most.
const UPDATE_TRIES = 5;

/**
 * Reads the room, applies `change`, and saves only if nobody saved it in between. If someone did (both
 * players pressing at the same moment), it starts over on the newer room, so no write is lost.
 * Returns null if the room doesn't exist.
 */
async function update<R>(
	gameId: string,
	change: (game: MemoryMatchGameRoom) => RoomChange<R>,
): Promise<RoomChange<R> | null> {
	for (let attempt = 0; attempt < UPDATE_TRIES; attempt++) {
		const game = await get(gameId);
		if (!game) return null;
		const outcome = change(game);
		if (!outcome.save) return outcome;
		// The stored text is JSON.stringify of a room, so stringifying what we read gives that text back.
		const saved = await redisInstance.setIfUnchanged(
			key(gameId),
			JSON.stringify(game),
			JSON.stringify(outcome.save),
			MEMORY_MATCH_GAME_TTL,
		);
		if (saved) return outcome;
	}
	throw new Error(`room kept changing during an update (${UPDATE_TRIES} tries)`);
}

export const memoryMatchStorage: GameStorage<MemoryMatchGameRoom> & { update: typeof update } = {
	save,
	get,
	delete: remove,
	update,
};
