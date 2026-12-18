import { BaseRedis } from "@/db/redis/redis.base";

// Dev/test only: in-process stand-in for Redis, used when REDIS_DRIVER=memory.
// Kept on globalThis so every route bundle in the dev server shares one store.

type Entry = { value: string; expiresAt: number | null };

const globalStore = globalThis as unknown as { __memoryRedis?: Map<string, Entry> };
const store = (globalStore.__memoryRedis ??= new Map<string, Entry>());

function live(key: string): Entry | null {
	const entry = store.get(key);
	if (!entry) return null;
	if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
		store.delete(key);
		return null;
	}
	return entry;
}

function patternToRegExp(pattern: string): RegExp {
	const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
	return new RegExp(`^${escaped}$`);
}

export class MemoryRedisImpl implements BaseRedis {
	async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
		store.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null });
	}

	async get(key: string): Promise<string | null> {
		return live(key)?.value ?? null;
	}

	async setIfUnchanged(key: string, expected: string, value: string, ttlSeconds: number): Promise<boolean> {
		// One synchronous step, so nothing can land between the check and the write.
		if (live(key)?.value !== expected) return false;
		store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
		return true;
	}

	async del(key: string): Promise<void> {
		store.delete(key);
	}

	async expire(key: string, ttlSeconds: number): Promise<void> {
		const entry = live(key);
		if (entry) entry.expiresAt = Date.now() + ttlSeconds * 1000;
	}

	async scan(_cursor: string, pattern: string): Promise<{ keys: string[]; nextCursor: string }> {
		const re = patternToRegExp(pattern);
		const keys = [...store.keys()].filter((key) => re.test(key) && live(key));
		return { keys, nextCursor: "0" };
	}
}
