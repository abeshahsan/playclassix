import type Pusher from "pusher-js";

/**
 * Browser Pusher client. `pusher-js` is loaded here on first use, not with the page, so the page
 * can show before it arrives. NEXT_PUBLIC_PUSHER_HOST/PORT (set at build time) point it at a local
 * Pusher-compatible server for offline testing; unset in production.
 */
export async function createPusherClient(options: { authEndpoint?: string } = {}): Promise<Pusher> {
	const { default: Pusher } = await import("pusher-js");
	const key = process.env.NEXT_PUBLIC_PUSHER_KEY!;
	const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER!;
	const host = process.env.NEXT_PUBLIC_PUSHER_HOST;
	// Needed for private and presence channels: the app's route signs the subscription.
	const auth =
		options.authEndpoint ?
			{ channelAuthorization: { endpoint: options.authEndpoint, transport: "ajax" as const } }
		:	{};

	if (host) {
		return new Pusher(key, {
			cluster,
			wsHost: host,
			wsPort: Number(process.env.NEXT_PUBLIC_PUSHER_PORT) || 6001,
			forceTLS: false,
			enabledTransports: ["ws"],
			...auth,
		});
	}

	return new Pusher(key, { cluster, forceTLS: true, ...auth });
}
