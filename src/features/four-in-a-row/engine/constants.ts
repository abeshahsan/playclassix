export const FOUR_IN_A_ROW_GAME_KEY_PREFIX = "game:four-in-a-row:";
export const FOUR_IN_A_ROW_GAME_TTL = 60 * 60 * 2;
export const FOUR_IN_A_ROW_MAX_PLAYERS = 2;

// A presence channel: only the room's players may subscribe (see the pusher-auth route), and Pusher
// tells each side when the other connects or leaves.
export const FOUR_IN_A_ROW_CHANNEL_PREFIX = "presence-four-in-a-row-";
export const fourInARowChannel = (gameId: string) => `${FOUR_IN_A_ROW_CHANNEL_PREFIX}${gameId}`;
export const FOUR_IN_A_ROW_PUSHER_AUTH_ENDPOINT = "/api/games/four-in-a-row/pusher-auth";
export const FOUR_IN_A_ROW_EVENT_UPDATED = "game-updated";

/** Header carrying the browser's live-connection id, so the server can leave that socket out of the update it sends. */
export const SOCKET_ID_HEADER = "X-Pusher-Socket-Id";
