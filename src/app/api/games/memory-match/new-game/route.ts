import { memoryMatchEngine } from "@/features/memory-match/engine";
import { memoryMatchStorage } from "@/features/memory-match/engine/storage";
import { getPlayerFromCookies } from "@/shared/utils/player-from-cookies";
import { MemoryMatchGameDifficulty } from "@/features/memory-match/types";

export async function POST(request: Request) {
	const gameId = crypto.randomUUID();
	const { difficulty } = (await request.json()) as { difficulty: MemoryMatchGameDifficulty };

	const player = await getPlayerFromCookies();
	if (!player) {
		return Response.json({ error: "Your session is missing. Reload the page and try again." }, { status: 401 });
	}
	const { id: userId, username, avatar } = player;

	const game = memoryMatchEngine.createGame({
		gameId,
		hostId: userId,
		hostUsername: username,
		hostAvatar: avatar,
		difficulty,
	});
	await memoryMatchStorage.save(game);

	return new Response(JSON.stringify({ gameId, game }), {
		status: 200,
		headers: { "Content-Type": "application/json" },
	});
}
