/**
 * One way to call our API from the browser, for every game: a request always ends, with the reply or with an
 * `ApiError` whose message can be shown to the player.
 */

const NO_CONNECTION = "Can't reach the server. Check your connection and try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Try again in a moment.";

/** After this long without a full answer, the request counts as lost and the player can try again. */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * `status` is the HTTP status, or 0 when no usable answer came back. `reply` is what the server sent along
 * with the error, such as the current game.
 */
export class ApiError<TReply = Record<string, unknown>> extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly reply?: Partial<TReply>,
		readonly timedOut = false,
	) {
		super(message);
	}

	/** Worth trying again: no connection, or trouble on the server. */
	get retryable() {
		return this.status === 0 || this.status >= 500;
	}
}

/**
 * For TanStack Query's `retry`: twice more, and only if that can help. Not after a timeout, or the player
 * would wait for three of them before seeing a message.
 */
export function retryRequest(count: number, error: Error): boolean {
	return count < 2 && (!(error instanceof ApiError) || (error.retryable && !error.timedOut));
}

/** The reply as an object; anything else (an HTML error page, half a reply) becomes `{}`. */
function parse(text: string): Record<string, unknown> {
	try {
		return JSON.parse(text) ?? {};
	} catch {
		return {};
	}
}

/**
 * Sends the request and gives back the reply. `isWhole` says whether a good reply has what it should;
 * without it, something on the way broke the reply (cut off, or replaced by a login page).
 */
export async function requestJson<TReply>(
	url: string,
	isWhole: (data: Record<string, unknown>) => boolean,
	{ signal, ...init }: Omit<RequestInit, "signal"> & { signal?: AbortSignal } = {},
): Promise<TReply> {
	// Stops the request when the caller cancels it or when it takes too long.
	const request = new AbortController();
	const cancel = () => request.abort();
	if (signal?.aborted) cancel();
	signal?.addEventListener("abort", cancel, { once: true });
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		cancel();
	}, REQUEST_TIMEOUT_MS);

	let response: Response;
	let text: string;
	try {
		response = await fetch(url, { ...init, signal: request.signal });
		text = await response.text();
	} catch (error) {
		// A cancelled request is not a connection problem; let the caller see the abort.
		if (signal?.aborted) throw error;
		throw new ApiError(NO_CONNECTION, 0, undefined, timedOut);
	} finally {
		clearTimeout(timer);
		signal?.removeEventListener("abort", cancel);
	}

	const data = parse(text);
	if (!response.ok) {
		// Our routes send a readable `error`; anything else (a proxy page, a crash) gets a general message.
		const message =
			typeof data.error === "string" && data.error ? data.error
			: response.status >= 500 ? SERVER_TROUBLE
			: `Request failed (${response.status}).`;
		throw new ApiError(message, response.status, data);
	}
	if (!isWhole(data)) throw new ApiError(NO_CONNECTION, 0);
	return data as TReply;
}

/** Calls a game's route, e.g. `postToGame("tic-tac-toe/move", …)`. Every good reply carries the game. */
export function postToGame<TReply extends { game: unknown }>(
	path: string,
	body: unknown,
	{ signal, headers }: { signal?: AbortSignal; headers?: Record<string, string> } = {},
): Promise<TReply> {
	return requestJson<TReply>(`/api/games/${path}`, (data) => !!data.game, {
		method: "POST",
		headers: { "Content-Type": "application/json", ...headers },
		body: JSON.stringify(body),
		signal,
	});
}
