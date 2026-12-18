import Pusher from "pusher";

// PUSHER_HOST/PUSHER_PORT point at a local Pusher-compatible server for offline testing.
// Unset in production, where the cluster is used.
export const pusher = process.env.PUSHER_HOST
	? new Pusher({
			appId: process.env.PUSHER_APP_ID!,
			key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
			secret: process.env.PUSHER_SECRET!,
			host: process.env.PUSHER_HOST,
			port: process.env.PUSHER_PORT,
			useTLS: false,
		})
	: new Pusher({
			appId: process.env.PUSHER_APP_ID!,
			key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
			secret: process.env.PUSHER_SECRET!,
			cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
			useTLS: true,
		});
