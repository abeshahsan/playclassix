import { useQuery } from "@tanstack/react-query";
import { Gamer } from "@/shared/types";
import { requestJson, retryRequest } from "@/shared/utils/api-request";

export type FetchGamerOptions = {
	signal?: AbortSignal;
};

/**
 * Throws when the player can't be loaded. Never returns "no player" for that: a failed refetch would then
 * replace the player already on screen, and the game with it.
 */
export async function fetchGamer({ signal }: FetchGamerOptions): Promise<Gamer> {
	const data = await requestJson<{ uid: string; username: string; avatar?: string }>("/api/me", (d) => !!d.uid, { signal });
	return {
		id: data.uid,
		ign: data.username,
		avatar: data.avatar || "/assets/avatars/avatar-1.svg",
	};
}

export function useGamer() {
	return useQuery({
		queryKey: ["gamer"],
		queryFn: async ({ signal }) => fetchGamer({ signal }),
		retry: retryRequest,
	});
}
