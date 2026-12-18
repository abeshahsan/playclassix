import { memo } from "react";
import { TicTacToeGameRoom } from "@/features/tic-tac-toe/types";
import { markOf } from "@/features/tic-tac-toe/engine";
import { Mark } from "./mark";

/** Both players with their mark and rounds won in this room; draws in the middle. */
function PlayersBarComponent({
	game,
	myId,
	opponentOffline = false,
}: {
	game: TicTacToeGameRoom;
	myId: string;
	opponentOffline?: boolean;
}) {
	// X on the left so the order matches who moves first this round.
	const players = [
		game.players.find((p) => p.id === game.xPlayerId),
		game.players.find((p) => p.id !== game.xPlayerId),
	];
	const playing = game.status === "in-progress";

	const side = (index: number) => {
		const player = players[index];
		if (!player) return <div />;
		const mark = markOf(game, player.id)!;
		const isTurn = playing && game.currentTurn === player.id;
		const offline = opponentOffline && player.id !== myId;
		return (
			<div
				data-player={mark}
				data-offline={offline || undefined}
				className={`flex items-center gap-2 min-w-0 rounded-xl p-2 border-2 transition-colors ${
					isTurn ? "border-(--brand)/50 bg-brand-muted" : "border-transparent"
				} ${index === 1 ? "flex-row-reverse text-right" : ""}`}
			>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={player.avatar}
					alt=''
					className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full shrink-0 transition-opacity ${offline ? "opacity-40 grayscale" : ""}`}
				/>
				<div className='min-w-0'>
					<p
						className={`flex items-center gap-1 text-sm font-semibold text-text-primary ${index === 1 ? "justify-end" : ""}`}
					>
						<span className='truncate'>{player.username}</span>
						{player.id === myId && <span className='shrink-0 text-text-tertiary font-normal'>(You)</span>}
					</p>
					{/* Wraps on narrow phones, so "offline" drops below instead of running into the draws. */}
					<div className={`flex flex-wrap items-center gap-x-1.5 ${index === 1 ? "justify-end" : ""}`}>
						<Mark
							mark={mark}
							className='w-4 h-4 shrink-0'
						/>
						<span
							className='text-xs text-text-secondary whitespace-nowrap'
							data-wins
						>
							{player.score} {player.score === 1 ? "win" : "wins"}
						</span>
						{/* On this line, not beside the name: there it would squeeze the name to "A…". */}
						{offline && (
							<span
								className='text-xs text-text-tertiary whitespace-nowrap'
								data-offline-label
							>
								· offline
							</span>
						)}
					</div>
				</div>
			</div>
		);
	};

	return (
		<div className='grid grid-cols-[1fr_auto_1fr] items-center gap-2'>
			{side(0)}
			<div className='text-center px-1'>
				<p className='text-xs text-text-tertiary'>Draws</p>
				<p
					className='text-sm font-semibold text-text-secondary'
					data-draws
				>
					{game.draws}
				</p>
			</div>
			{side(1)}
		</div>
	);
}

export const PlayersBar = memo(PlayersBarComponent);
