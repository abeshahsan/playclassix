// "v2": rooms from before December 2026 have another shape. They count as expired instead of breaking the screen.
export const MEMORY_MATCH_GAME_KEY_PREFIX = "game:memory-match:v2:";
export const MEMORY_MATCH_GAME_TTL = 60 * 60 * 2;

// A presence channel: only the room's players may subscribe (see the pusher-auth route), and Pusher
// tells each side when the other connects or leaves.
export const MEMORY_MATCH_CHANNEL_PREFIX = "presence-memory-match-";
export const memoryMatchChannel = (gameId: string) => `${MEMORY_MATCH_CHANNEL_PREFIX}${gameId}`;
export const MEMORY_MATCH_PUSHER_AUTH_ENDPOINT = "/api/games/memory-match/pusher-auth";
export const MEMORY_MATCH_EVENT_UPDATED = "game-updated";

/** Header carrying the browser's live-connection id, so the server can leave that socket out of the update it sends. */
export const SOCKET_ID_HEADER = "X-Pusher-Socket-Id";

export const MEMORY_MATCH_CARD_SLUGS = [
	"apple",
	"balloon",
	"butterfly",
	"cat",
	"circus",
	"cupcake",
	"diamond",
	"dice",
	"fire",
	"flower",
	"fox",
	"lightning",
	"moon",
	"music",
	"octopus",
	"panda",
	"parrot",
	"pizza",
	"puzzle",
	"rainbow",
	"rocket",
	"star",
	"target",
	"unicorn",
];

/** Pairs per difficulty. */
export const MEMORY_MATCH_DIFFICULTY_CARD_COUNT = {
	easy: 8,
	medium: 12,
	hard: 16,
} as const;

export const MEMORY_MATCH_MAX_PLAYERS = 2;

export const cardImage = (word: string) => `/assets/cards/card-${word}-200x280.webp`;
