export const TIC_TAC_TOE_GAME_KEY_PREFIX = "game:tic-tac-toe:";
export const TIC_TAC_TOE_GAME_TTL = 60 * 60 * 2;
export const TIC_TAC_TOE_MAX_PLAYERS = 2;

// A presence channel: only the room's players may subscribe (see the pusher-auth route), and Pusher
// tells each side when the other connects or leaves.
export const TIC_TAC_TOE_CHANNEL_PREFIX = "presence-tic-tac-toe-";
export const ticTacToeChannel = (gameId: string) => `${TIC_TAC_TOE_CHANNEL_PREFIX}${gameId}`;
export const TIC_TAC_TOE_PUSHER_AUTH_ENDPOINT = "/api/games/tic-tac-toe/pusher-auth";
export const TIC_TAC_TOE_EVENT_UPDATED = "game-updated";

/** Header carrying the browser's live-connection id, so the server can leave that socket out of the update it sends. */
export const SOCKET_ID_HEADER = "X-Pusher-Socket-Id";
