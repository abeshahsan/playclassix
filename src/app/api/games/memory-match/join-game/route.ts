import { memoryMatchStorage } from "@/features/memory-match/engine/storage";
import { memoryMatchEngine } from "@/features/memory-match/engine";
import { pusher } from "@/shared/utils/pusher";
import { getPlayerFromCookies } from "@/shared/utils/player-from-cookies";

export async function POST(request: Request) {
	const { gameId } = await request.json();

	const player = await getPlayerFromCookies();
	if (!player) {
		return Response.json({ error: "Your session is missing. Reload the page and try again." }, { status: 401 });
	}
	const { id: userId, username, avatar } = player;

	const existingGame = await memoryMatchStorage.get(gameId);
	if (!existingGame || !memoryMatchEngine.canJoinGame(existingGame, userId)) {
		return new Response(JSON.stringify({ error: "Game not found or full" }), {
			status: 404,
			headers: { "Content-Type": "application/json" },
		});
	}

	const game = memoryMatchEngine.addPlayerToGame(existingGame, userId, username, avatar);
	await memoryMatchStorage.save(game);

	// Notify all players in the room about the new player
	try {
		await pusher.trigger(`memory-match-${gameId}`, "player-joined", {
			player: { id: userId, username },
			game,
		});
	} catch (error) {
		console.error("Pusher trigger error:", error);
	}

	// If game just started (second player joined), notify everyone
	if (game.status === "in-progress" && game.players.length === 2) {
		await pusher.trigger(`memory-match-${gameId}`, "game-started", {
			game,
		});
	}

	return new Response(JSON.stringify({ success: true, game }), {
		status: 200,
		headers: { "Content-Type": "application/json" },
	});
}
