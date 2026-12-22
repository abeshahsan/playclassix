import { createHash } from "crypto";
import { cookies } from "next/headers";
import { getAvatarPath } from "@/shared/utils/avatar";

export interface CookiePlayer {
	/** The public id (see `publicPlayerId`), never the cookie itself. */
	id: string;
	username: string;
	avatar: string;
}

/**
 * The id everyone may see: in rooms, live messages, stats and logs. The `uid` cookie works like a password,
 * since whoever has it is that player, so it must never leave the server. The hash can't be turned back into it.
 */
export function publicPlayerId(uid: string): string {
	return createHash("sha256").update(uid).digest("hex");
}

/** The player behind this request, or null if the browser has no `uid` cookie yet. */
export async function getPlayerFromCookies(): Promise<CookiePlayer | null> {
	const store = await cookies();
	const uid = store.get("uid")?.value;
	if (!uid) return null;

	const avatarNumber = parseInt(store.get("avatarNumber")?.value ?? "", 10);
	return {
		id: publicPlayerId(uid),
		// The form allows 20 characters, but a cookie can be edited, and this name goes to the opponent's screen.
		username: store.get("username")?.value.trim().slice(0, 20) || "Player",
		avatar: Number.isInteger(avatarNumber) ? getAvatarPath(avatarNumber) : "/assets/avatars/avatar-1.svg",
	};
}

/**
 * The raw cookie, which was the player id until December 2026. Only for finding what was saved under it;
 * never send, store or log it.
 */
export async function getSecretPlayerId(): Promise<string | null> {
	return (await cookies()).get("uid")?.value ?? null;
}
