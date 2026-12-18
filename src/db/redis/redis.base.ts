export interface BaseRedis {
	set(key: string, value: string, ttlSeconds?: number): Promise<void>;
	get(key: string): Promise<string | null>;
	/**
	 * Writes `value` only if the key still holds exactly `expected`, in one atomic step; false if it changed
	 * (or is gone). Lets a read-change-write skip over a write that landed in between.
	 */
	setIfUnchanged(key: string, expected: string, value: string, ttlSeconds: number): Promise<boolean>;
	del(key: string): Promise<void>;
	expire(key: string, ttlSeconds: number): Promise<void>;
	scan(cursor: string, pattern: string, count: number): Promise<{ keys: string[]; nextCursor: string }>;
}

// KEYS[1] key · ARGV[1] expected value · ARGV[2] new value · ARGV[3] ttl in seconds
export const SET_IF_UNCHANGED_SCRIPT = `if redis.call("GET", KEYS[1]) == ARGV[1] then redis.call("SET", KEYS[1], ARGV[2], "EX", ARGV[3]) return 1 end return 0`;
