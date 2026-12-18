import { cookies } from "next/headers";
import { getAvatarPath } from "@/shared/utils/avatar";

export interface CookiePlayer {
	id: string;
	username: string;
	avatar: string;
}

/** The player behind this request, or null if the browser has no `uid` cookie yet. */
export async function getPlayerFromCookies(): Promise<CookiePlayer | null> {
	const store = await cookies();
	const id = store.get("uid")?.value;
	if (!id) return null;

	const avatarNumber = parseInt(store.get("avatarNumber")?.value ?? "", 10);
	return {
		id,
		username: store.get("username")?.value || "Player",
		avatar: Number.isInteger(avatarNumber) ? getAvatarPath(avatarNumber) : "/assets/avatars/avatar-1.svg",
	};
}
