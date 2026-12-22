import { memo } from "react";
import { ChessEndReason, ChessGameRoom } from "@/features/chess/types";
import { currentPlayerId } from "@/features/chess/engine";

const DRAW_REASON: Partial<Record<ChessEndReason, string>> = {
	stalemate: "stalemate",
	"dead-position": "neither side can ever give checkmate",
	"fivefold-repetition": "the same position came up five times",
	"seventy-five-moves": "75 moves each without a capture or a pawn move",
	agreement: "both players agreed",
	"threefold-repetition": "the same position came up three times",
	"fifty-moves": "50 moves each without a capture or a pawn move",
};

/** Under the board: whose turn it is, or how the round ended and why. */
function StatusLineComponent({
	game,
	myId,
	check,
	opponentOffline = false,
}: {
	game: ChessGameRoom;
	myId: string;
	/** The side to move is in check. */
	check: boolean;
	/** The other player has closed the game (see useOpponentOffline). */
	opponentOffline?: boolean;
}) {
	const name = game.players.find((p) => p.id !== myId)?.username ?? "Your opponent";
	const iWon = game.winnerId === myId;
	const myTurn = currentPlayerId(game) === myId;

	let text: string;
	let detail: string | null = null;
	let tone = "text-text-secondary";

	if (game.status === "completed") {
		if (game.winnerId) {
			text = iWon ? "You win!" : `${name} wins`;
			if (iWon) tone = "text-success";
			detail =
				game.endReason === "checkmate" ? "Checkmate"
				: iWon ? `${name} resigned`
				: "You resigned";
		} else {
			text = "It's a draw";
			detail =
				game.endReason === "resignation-lone-king" ?
					"One player resigned, but a lone king can't win"
				:	((game.endReason && DRAW_REASON[game.endReason]) ?? null);
			if (detail) detail = detail[0].toUpperCase() + detail.slice(1);
		}
	} else if (myTurn) {
		text = check ? "Your turn. You're in check" : "Your turn";
		tone = "text-brand-text";
	} else if (opponentOffline) {
		text = `${name} left the game. Waiting for them to come back…`;
	} else {
		text = `Waiting for ${name}…`;
		if (check) detail = `${name} is in check`;
	}

	return (
		<div
			className='text-center'
			role='status'
			aria-live='polite'
			data-status
		>
			<p className={`text-lg font-semibold ${tone}`}>{text}</p>
			{detail && <p className='text-sm text-text-secondary'>{detail}</p>}
		</div>
	);
}

export const StatusLine = memo(StatusLineComponent);
