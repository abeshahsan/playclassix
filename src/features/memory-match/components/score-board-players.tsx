import { memo } from "react";
import { MemoryMatchPlayer } from "@/features/memory-match/types";

interface ScoreBoardPlayersProps {
	players: MemoryMatchPlayer[];
	myId: string;
	turnId: string;
	opponentOffline: boolean;
}

function ScoreBoardPlayersComponent({ players, myId, turnId, opponentOffline }: ScoreBoardPlayersProps) {
	return (
		<div className='grid grid-cols-2 gap-2 sm:gap-3'>
			{players.map((player) => {
				const isCurrent = turnId === player.id;
				const isMe = player.id === myId;
				const offline = opponentOffline && !isMe;

				return (
					<div
						key={player.id}
						data-player={isMe ? "me" : "opponent"}
						data-offline={offline || undefined}
						className={`p-2.5 sm:p-3 rounded-lg transition-all ${
							isCurrent ?
								"bg-brand-muted border-2 border-(--brand)/50 shadow-lg"
							:	"bg-bg-tertiary border-2 border-transparent"
						}`}
					>
						<div className='flex items-center gap-2'>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={player.avatar}
								alt=''
								className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 transition-opacity ${
									isCurrent ? "border-brand" : "border-surface-border"
								} ${offline ? "opacity-40 grayscale" : ""}`}
							/>
							<div className='flex-1 min-w-0'>
								<div className='flex items-center justify-between gap-1'>
									<p
										className={`flex min-w-0 gap-1 font-semibold text-xs sm:text-sm ${
											isCurrent ? "text-brand-text" : "text-text-secondary"
										}`}
									>
										<span className='truncate'>{player.username}</span>
										{isMe && <span className='shrink-0'>(You)</span>}
									</p>
									{isCurrent && (
										<div className='flex items-center gap-1 shrink-0'>
											<div className='h-2 w-2 bg-success rounded-full animate-pulse' />
											<span className='text-xs font-semibold text-success hidden sm:inline'>Turn</span>
										</div>
									)}
								</div>
								<p className='text-xs text-text-tertiary'>
									<span data-score>Score: {player.score}</span>
									{offline && " · offline"}
								</p>
							</div>
						</div>
					</div>
				);
			})}
		</div>
	);
}

export const ScoreBoardPlayers = memo(ScoreBoardPlayersComponent);
