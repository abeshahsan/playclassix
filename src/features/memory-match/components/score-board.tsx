import { memo } from "react";
import { FiHash } from "react-icons/fi";
import { MemoryMatchView } from "@/features/memory-match/types";
import { ScoreBoardPlayers } from "./score-board-players";
import { TurnIndicator } from "./turn-indicator";

interface GameStatusBarProps {
	game: MemoryMatchView;
	myId: string;
	/** Whose turn to show; it stays with the last player until the cards they turned over have been seen. */
	turnId: string;
	opponentOffline: boolean;
}

function GameStatusBarComponent({ game, myId, turnId, opponentOffline }: GameStatusBarProps) {
	// Compact mode for larger card counts
	const isCompact = game.cards.length > 16;
	const padding = isCompact ? "p-3" : "p-4";
	const marginBottom = isCompact ? "mb-3" : "mb-4 sm:mb-6";
	const innerSpacing = isCompact ? "mb-2" : "mb-3";
	const opponent = game.players.find((p) => p.id !== myId);

	return (
		<div
			className={`bg-surface backdrop-blur-sm rounded-xl border border-surface-border ${padding} ${marginBottom}`}
			style={{ boxShadow: "var(--shadow-md)" }}
		>
			<div className={`flex justify-between items-center ${innerSpacing}`}>
				<div className='text-sm'>
					<span className='font-semibold text-text-secondary'>Moves: </span>
					<span className='text-lg font-bold text-brand-text'>{game.moves}</span>
				</div>
				<div className='text-sm inline-flex items-center gap-1'>
					<FiHash className='w-3 h-3 text-text-tertiary' />
					<span className='text-xs font-mono text-text-tertiary'>{game.gameId.slice(0, 8)}</span>
				</div>
			</div>

			<ScoreBoardPlayers
				players={game.players}
				myId={myId}
				turnId={turnId}
				opponentOffline={opponentOffline}
			/>

			{game.status === "in-progress" && (
				<TurnIndicator
					isMyTurn={turnId === myId}
					opponentName={opponent?.username ?? "your opponent"}
					opponentOffline={opponentOffline}
				/>
			)}
		</div>
	);
}

export const GameStatusBar = memo(GameStatusBarComponent);
