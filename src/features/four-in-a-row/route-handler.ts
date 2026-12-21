import { CookiePlayer, getPlayerFromCookies } from "@/shared/utils/player-from-cookies";
import { SOCKET_ID_HEADER } from "./engine/constants";

/** Filled in by the handler as it learns things, so a failure can be logged with them. */
export interface RouteContext {
	player: CookiePlayer;
	gameId?: string;
	/** The caller's live-connection id, if it sent a valid one: its own update is not sent back to it. */
	socketId?: string;
}

// Pusher socket ids look like "123.456"; Pusher rejects a trigger with anything else, so drop it instead.
const SOCKET_ID = /^\d+\.\d+$/;

export const SERVER_ERROR_MESSAGE = "Something went wrong on our side. Try again in a moment.";

/**
 * Wraps a Four in a Row API route: reads the player from the cookie (401 without one), and turns any
 * unexpected failure (Redis down, corrupt data) into a logged line plus a JSON 500 the client can show.
 */
export function fourInARowRoute(name: string, handler: (request: Request, ctx: RouteContext) => Promise<Response>) {
	return async (request: Request): Promise<Response> => {
		let ctx: RouteContext | undefined;
		try {
			// The player comes from the cookie, never from the request body.
			const player = await getPlayerFromCookies();
			if (!player) {
				return Response.json({ error: "Your session is missing. Reload the page and try again." }, { status: 401 });
			}
			const socketId = request.headers.get(SOCKET_ID_HEADER) ?? "";
			ctx = { player, socketId: SOCKET_ID.test(socketId) ? socketId : undefined };
			return await handler(request, ctx);
		} catch (error) {
			console.error(
				`[four-in-a-row] ${name} failed gameId=${ctx?.gameId ?? "-"} player=${ctx?.player.id ?? "-"}`,
				error,
			);
			return Response.json({ error: SERVER_ERROR_MESSAGE }, { status: 500 });
		}
	};
}

/** Request body as an object; anything that isn't a JSON object becomes `{}` (and fails validation). */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
	const body: unknown = await request.json().catch(() => null);
	return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

export const GAME_NOT_FOUND_MESSAGE = "This game doesn't exist or has expired.";
