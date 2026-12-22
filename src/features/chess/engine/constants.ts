export const CHESS_GAME_KEY_PREFIX = "game:chess:";
export const CHESS_GAME_TTL = 60 * 60 * 24; // a day: a chess game has long thinks and no clock
export const CHESS_MAX_PLAYERS = 2;

// A presence channel: only the room's players may subscribe (see the pusher-auth route), and Pusher
// tells each side when the other connects or leaves.
export const CHESS_CHANNEL_PREFIX = "presence-chess-";
export const chessChannel = (gameId: string) => `${CHESS_CHANNEL_PREFIX}${gameId}`;
export const CHESS_PUSHER_AUTH_ENDPOINT = "/api/games/chess/pusher-auth";
export const CHESS_EVENT_UPDATED = "game-updated";

/** Header carrying the browser's live-connection id, so the server can leave that socket out of the update it sends. */
export const SOCKET_ID_HEADER = "X-Pusher-Socket-Id";
