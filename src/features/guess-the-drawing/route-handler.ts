import { CookiePlayer, getPlayerFromCookies } from "@/shared/utils/player-from-cookies";
import { ActionResult, guessTheDrawingEngine } from "./engine";
import { guessTheDrawingStorage } from "./engine/storage";
import { getSketch } from "./sketches";
import { GuessTheDrawingErrorType, GuessTheDrawingGame, GuessTheDrawingReply } from "./types";

/** Filled in by the handler as it learns things, so a failure can be logged with them. */
export interface RouteContext {
	player: CookiePlayer;
	gameId?: string;
}

const SERVER_ERROR_MESSAGE = "Something went wrong on our side. Try again in a moment.";
const GAME_NOT_FOUND_MESSAGE = "This game doesn't exist or has expired.";

const ERRORS: Record<GuessTheDrawingErrorType, { message: string; status: number }> = {
	not_your_game: { message: "This game belongs to another player.", status: 403 },
	round_over: { message: "This drawing is already over.", status: 409 },
	time_up: { message: "Time's up.", status: 409 },
	round_not_over: { message: "This drawing isn't over yet.", status: 409 },
	game_over: { message: "This game is over.", status: 409 },
	invalid_guess: { message: "Type a word, up to 40 letters.", status: 400 },
	already_tried: { message: "You already tried that.", status: 422 },
	too_fast: { message: "That's a lot of guesses. Wait a moment.", status: 429 },
};

/** Game ids are made by `crypto.randomUUID()`. Anything else must not get as far as a storage key. */
const GAME_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * Wraps a Guess the Drawing API route: takes JSON only, reads the player from the cookie (401 without one), and turns any
 * unexpected failure (Redis down, corrupt data) into a logged line plus a JSON 500 the client can show.
 */
export function guessTheDrawingRoute(name: string, handler: (request: Request, ctx: RouteContext) => Promise<Response>) {
	return async (request: Request): Promise<Response> => {
		let ctx: RouteContext | undefined;
		try {
			// Another website can make a visitor's browser post a form here, but not JSON.
			if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
				return Response.json({ error: "Send JSON." }, { status: 415 });
			}
			// The player comes from the cookie, never from the request body.
			const player = await getPlayerFromCookies();
			if (!player) {
				return Response.json({ error: "Your session is missing. Reload the page and try again." }, { status: 401 });
			}
			ctx = { player };
			return await handler(request, ctx);
		} catch (error) {
			console.error(
				`[guess-the-drawing] ${name} failed gameId=${ctx?.gameId ?? "-"} player=${ctx?.player.id ?? "-"}`,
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

export const badRequest = (error: string) => Response.json({ error }, { status: 400 });

/** The reply every route sends: the game without the current word, and stats once it's over. */
export async function reply(
	game: GuessTheDrawingGame,
	{ stats, error, status }: { stats?: GuessTheDrawingReply["stats"]; error?: string; status?: number } = {},
) {
	const body: GuessTheDrawingReply & { error?: string } = {
		game: guessTheDrawingEngine.toView(game, ({ word, sketch }) => getSketch(word, sketch), Date.now()),
		stats:
			stats !== undefined ? stats
			: game.status === "finished" ? await guessTheDrawingStorage.getStats(game.playerId)
			: null,
		...(error && { error }),
	};
	return Response.json(body, { status });
}

/**
 * Runs one action of the rules on a stored game, saves what it changed, and replies. A rejected action still
 * sends the game along, so the browser can catch up. The save that finishes a game also counts it in the stats:
 * a finished game can't change any more, so that happens once.
 */
export async function act(
	ctx: RouteContext,
	gameId: string,
	action: (game: GuessTheDrawingGame, now: number) => ActionResult,
): Promise<Response> {
	if (!GAME_ID.test(gameId)) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });
	ctx.gameId = gameId;
	const outcome = await guessTheDrawingStorage.update(gameId, (game) => {
		const { game: changed, error } = action(game, Date.now());
		return { save: changed, result: { game: changed ?? game, error } };
	});
	if (!outcome) return Response.json({ error: GAME_NOT_FOUND_MESSAGE }, { status: 404 });

	const { game, error } = outcome.result;
	// Someone else's game stays hidden.
	if (error === "not_your_game") return Response.json({ error: ERRORS[error].message }, { status: ERRORS[error].status });

	let stats: GuessTheDrawingReply["stats"] | undefined;
	if (outcome.save?.status === "finished") {
		try {
			stats = await guessTheDrawingStorage.addToStats(game);
		} catch (statsError) {
			// The game still stands without its stats.
			console.error(`[guess-the-drawing] stats update failed gameId=${gameId} player=${ctx.player.id}`, statsError);
			stats = null;
		}
	}
	return reply(game, { stats, ...(error && { error: ERRORS[error].message, status: ERRORS[error].status }) });
}
