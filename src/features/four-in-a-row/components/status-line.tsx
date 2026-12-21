import { memo } from "react";
import { FourInARowGameRoom } from "@/features/four-in-a-row/types";

/** One line under the board: whose turn it is, or how the round ended. */
function StatusLineComponent({
	game,
	myId,
	opponentOffline = false,
}: {
	game: FourInARowGameRoom;
	myId: string;
	/** The other player has closed the game (see useOpponentOffline). */
	opponentOffline?: boolean;
}) {
	const opponent = game.players.find((p) => p.id !== myId);
	const opponentName = opponent?.username ?? "your opponent";

	let text: string;
	let tone = "text-text-secondary";

	if (game.status === "completed") {
		if (game.winnerId === null) {
			text = "It's a draw";
		} else if (game.winnerId === myId) {
			text = "You win!";
			tone = "text-success";
		} else {
			text = `${opponentName} wins`;
		}
	} else if (game.currentTurn === myId) {
		text = "Your turn";
		tone = "text-brand-text";
	} else if (opponentOffline) {
		text = `${opponentName} left the game. Waiting for them to come back…`;
	} else {
		text = `Waiting for ${opponentName}…`;
	}

	return (
		<p
			className={`text-center text-lg font-semibold ${tone}`}
			role='status'
			aria-live='polite'
			data-status
		>
			{text}
		</p>
	);
}

export const StatusLine = memo(StatusLineComponent);
