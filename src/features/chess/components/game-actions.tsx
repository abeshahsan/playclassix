import { useState } from "react";
import { ChessAction, ChessGameRoom } from "@/features/chess/types";
import { canOfferDraw, claimableDraw, ChessPosition } from "@/features/chess/engine";

const PLAIN =
	"rounded-xl border border-surface-border px-4 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-hover transition-colors disabled:opacity-60";
const MAIN =
	"rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60";

/** Everything besides moving: draws and resigning. */
export function GameActions({
	game,
	position,
	myId,
	busy,
	onAction,
}: {
	game: ChessGameRoom;
	position: ChessPosition;
	myId: string;
	busy: boolean;
	onAction: (action: ChessAction) => void;
}) {
	// The round being given up, so a rematch never opens with the question still on screen.
	const [resigning, setResigning] = useState<number | null>(null);
	const opponent = game.players.find((p) => p.id !== myId)?.username ?? "Your opponent";
	const claim = claimableDraw(position);
	const theirOffer = game.drawOffer !== null && game.drawOffer !== myId;

	const button = (label: string, action: ChessAction, style = PLAIN) => (
		<button
			type='button'
			disabled={busy}
			onClick={() => {
				setResigning(null);
				onAction(action);
			}}
			className={style}
		>
			{label}
		</button>
	);

	return (
		<div className='space-y-3'>
			{theirOffer && (
				<div
					className='flex flex-wrap items-center justify-center gap-2'
					role='status'
					data-draw-offer
				>
					<p className='text-sm text-text-primary'>{opponent} offers a draw.</p>
					{button("Accept", "accept-draw", MAIN)}
					{button("Decline", "decline-draw")}
				</div>
			)}
			{claim && (
				<div className='flex flex-wrap items-center justify-center gap-2'>
					<p className='text-sm text-text-primary'>
						{claim === "threefold-repetition" ?
							"Same position three times."
						:	"50 moves each without a capture or a pawn move."}
					</p>
					{button("Claim a draw", "claim-draw", MAIN)}
				</div>
			)}
			{resigning === game.round ?
				<div className='flex flex-wrap items-center justify-center gap-2'>
					<p className='text-sm text-text-primary'>Give up this round?</p>
					{button("Yes, resign", "resign", MAIN)}
					<button
						type='button'
						onClick={() => setResigning(null)}
						className={PLAIN}
					>
						Keep playing
					</button>
				</div>
			:	<div className='flex flex-wrap items-center justify-center gap-2'>
					{game.drawOffer === myId ?
						<p className='px-2 text-sm text-text-secondary'>Draw offered</p>
					:	canOfferDraw(game, myId) && !theirOffer && button("Offer a draw", "offer-draw")}
					<button
						type='button'
						onClick={() => setResigning(game.round)}
						className={PLAIN}
					>
						Resign
					</button>
				</div>
			}
		</div>
	);
}
