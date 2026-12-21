import { CookiePlayer, getPlayerFromCookies } from "@/shared/utils/player-from-cookies";
import { GuessTheWordGame, GuessTheWordReply } from "./types";
import { guessTheWordEngine } from "./engine";
import { guessTheWordStorage } from "./engine/storage";

/** Filled in by the handler as it learns things, so a failure can be logged with them. */
export interface RouteContext {
	player: CookiePlayer;
	gameId?: string;
}

export const SERVER_ERROR_MESSAGE = "Something went wrong on our side. Try again in a moment.";
export const GAME_NOT_FOUND_MESSAGE = "This game doesn't exist or has expired.";
export const NOT_YOUR_GAME_MESSAGE = "This game belongs to another player.";

/**
 * Wraps a Guess the Word API route: reads the player from the cookie (401 without one), and turns any
 * unexpected failure (Redis down, corrupt data) into a logged line plus a JSON 500 the client can show.
 */
export function guessTheWordRoute(name: string, handler: (request: Request, ctx: RouteContext) => Promise<Response>) {
	return async (request: Request): Promise<Response> => {
		let ctx: RouteContext | undefined;
		try {
			// The player comes from the cookie, never from the request body.
			const player = await getPlayerFromCookies();
			if (!player) {
				return Response.json({ error: "Your session is missing. Reload the page and try again." }, { status: 401 });
			}
			ctx = { player };
			return await handler(request, ctx);
		} catch (error) {
			console.error(
				`[guess-the-word] ${name} failed gameId=${ctx?.gameId ?? "-"} player=${ctx?.player.id ?? "-"}`,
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

interface ReplyOptions {
	status?: number;
	/** A message for the player; the game still comes along so the browser can catch up with it. */
	error?: string;
	/** Already known (just updated); otherwise read once the game is over. */
	stats?: GuessTheWordReply["stats"];
}

/** The reply every route sends: the game without its answer while playing, and stats once it's over. */
export async function reply(game: GuessTheWordGame, { status, error, stats }: ReplyOptions = {}) {
	const body: GuessTheWordReply & { error?: string } = {
		game: guessTheWordEngine.toView(game),
		stats:
			stats !== undefined ? stats
			: game.status === "in-progress" ? null
			: await guessTheWordStorage.getStats(game.playerId),
		...(error && { error }),
	};
	return Response.json(body, { status });
}
