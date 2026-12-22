// Run: REDIS_DRIVER=memory npx tsx --test src/features/guess-the-word/engine/storage.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { redisInstance } from "@/db/redis";
import { publicPlayerId } from "@/shared/utils/player-from-cookies";
import { guessTheWordStorage } from "./storage";
import { emptyStats } from "./index";

const oldStats = { ...emptyStats(), played: 7, won: 5 };

test("stats saved under the cookie move to the public id, once", async () => {
	const id = publicPlayerId("ann-cookie");
	await redisInstance.set("stats:guess-the-word:ann-cookie", JSON.stringify(oldStats), 60);
	await guessTheWordStorage.adoptOldStats(id, "ann-cookie");
	assert.deepEqual(await guessTheWordStorage.getStats(id), oldStats);

	// Newer stats are not replaced by the old copy.
	await redisInstance.set(`stats-v2:guess-the-word:${id}`, JSON.stringify({ ...oldStats, played: 8 }), 60);
	await guessTheWordStorage.adoptOldStats(id, "ann-cookie");
	assert.equal((await guessTheWordStorage.getStats(id)).played, 8);
});

test("a public id used as a cookie doesn't fetch that player's stats", async () => {
	const victim = publicPlayerId("ann-cookie");
	for (const cookie of [victim, `player:${victim}`, `v2:${victim}`]) {
		const thief = publicPlayerId(cookie);
		await guessTheWordStorage.adoptOldStats(thief, cookie);
		assert.deepEqual(await guessTheWordStorage.getStats(thief), emptyStats());
	}
});
