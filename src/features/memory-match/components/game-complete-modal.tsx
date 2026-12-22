"use client";

import { MemoryMatchView } from "@/features/memory-match/types";
import { winnerOf } from "@/features/memory-match/engine";
import { memo } from "react";
import { FiAward, FiX, FiMinus, FiUsers } from "react-icons/fi";
import Link from "next/link";

interface GameCompleteModalProps {
	game: MemoryMatchView;
	myId: string;
	onRematch: () => void;
	rematchPending: boolean;
	rematchError: string | null;
}

function GameCompleteModalComponent({ game, myId, onRematch, rematchPending, rematchError }: GameCompleteModalProps) {
	const sortedPlayers = [...game.players].sort((a, b) => b.score - a.score);
	const winner = winnerOf(game.players);
	const isDraw = !winner;

	return (
		<div
			className='fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4'
			role='dialog'
			aria-modal='true'
			aria-labelledby='result-title'
			data-result
		>
			<div className='bg-surface rounded-2xl border border-surface-border max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl'>
				<div className='p-6 space-y-6'>
					{/* Header */}
					<div className='text-center space-y-2'>
						<div className='flex justify-center mb-3'>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={
									isDraw ?
										"/assets/ui/medals/medal-bronze-64.png"
									:	"/assets/ui/medals/medal-gold-64.png"
								}
								alt='Trophy'
								className='w-16 h-16'
							/>
						</div>
						<h2
							id='result-title'
							className='text-3xl font-bold text-text-primary wrap-anywhere'
						>
							{isDraw ? "It's a Draw!" : `${winner?.username} Wins!`}
						</h2>
						<p className='text-text-secondary'>
							{isDraw ? "Both players scored equally!" : `Congratulations ${winner?.username}!`}
						</p>
					</div>

					{/* Final Scores */}
					<div className='space-y-2'>
						<h3 className='text-sm font-semibold text-text-secondary text-center mb-3'>Final Scores</h3>
						{sortedPlayers.map((player, index) => {
							const isMe = myId === player.id;
							const isWinner = !isDraw && index === 0;

							return (
								<div
									key={player.id}
									className={`p-3 rounded-lg ${
										isWinner ?
											"bg-warning-muted border-2 border-warning/50"
										:	"bg-bg-tertiary border border-surface-border"
									}`}
								>
									<div className='flex items-center gap-3'>
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img
											src={player.avatar}
											alt={player.username}
											className='w-10 h-10 rounded-full border-2 border-surface-border'
										/>
										<div className='flex-1 min-w-0 flex justify-between items-center gap-3'>
											<span className='min-w-0 font-semibold text-text-primary inline-flex items-center gap-2'>
												{index === 0 && !isDraw && (
													/* eslint-disable-next-line @next/next/no-img-element */
													<img
														src='/assets/ui/medals/medal-gold-64.png'
														alt='#1'
														className='w-6 h-6 shrink-0'
													/>
												)}
												{index === 1 && !isDraw && (
													/* eslint-disable-next-line @next/next/no-img-element */
													<img
														src='/assets/ui/medals/medal-silver-64.png'
														alt='#2'
														className='w-6 h-6 shrink-0'
													/>
												)}
												<span className='min-w-0 wrap-anywhere text-sm sm:text-base'>
													{player.username} {isMe && "(You)"}
												</span>
											</span>
											<span className='shrink-0 font-bold text-lg text-brand-text'>
												{player.score} {player.score === 1 ? "match" : "matches"}
											</span>
										</div>
									</div>
								</div>
							);
						})}
					</div>

					{/* Session Stats */}
					<div className='bg-bg-tertiary/50 backdrop-blur-sm rounded-xl p-4 border border-surface-border'>
						<div className='flex items-center justify-center gap-2 mb-4'>
							<FiUsers className='w-4 h-4 text-text-secondary' />
							<h3 className='text-sm font-semibold text-text-secondary'>Session Stats Together</h3>
						</div>

						{/* Stats for both players */}
						<div className='space-y-4'>
							{game.players.map((player) => {
								const losses = game.players.find((p) => p.id !== player.id)?.wins ?? 0;

								return (
									<div
										key={player.id}
										className='space-y-2'
									>
										<div className='flex items-center gap-2'>
											{/* eslint-disable-next-line @next/next/no-img-element */}
											<img
												src={player.avatar}
												alt={player.username}
												className='w-6 h-6 rounded-full border border-surface-border'
											/>
											<p className='text-xs font-semibold text-text-primary'>
												{player.username} {player.id === myId && "(You)"}
											</p>
										</div>
										<div className='flex justify-around gap-4'>
											<div className='text-center'>
												<div className='flex items-center justify-center gap-1 mb-1'>
													<FiAward className='w-3 h-3 text-success' />
													<span className='text-xl font-bold text-text-primary'>
														{player.wins}
													</span>
												</div>
												<p className='text-xs text-text-secondary'>Wins</p>
											</div>
											<div className='text-center'>
												<div className='flex items-center justify-center gap-1 mb-1'>
													<FiX className='w-3 h-3 text-danger' />
													<span className='text-xl font-bold text-text-primary'>
														{losses}
													</span>
												</div>
												<p className='text-xs text-text-secondary'>Losses</p>
											</div>
											<div className='text-center'>
												<div className='flex items-center justify-center gap-1 mb-1'>
													<FiMinus className='w-3 h-3 text-text-secondary' />
													<span className='text-xl font-bold text-text-primary'>
														{game.draws}
													</span>
												</div>
												<p className='text-xs text-text-secondary'>Draws</p>
											</div>
										</div>
									</div>
								);
							})}
						</div>

						<p className='text-xs text-text-tertiary text-center mt-4'>
							{game.round} {game.round === 1 ? "game" : "games"} played together
						</p>
					</div>

					{/* Action Buttons */}
					<div className='space-y-2'>
						{rematchError && (
							<p
								className='text-center text-sm text-danger'
								role='alert'
							>
								{rematchError}
							</p>
						)}
						<button
							type='button'
							onClick={onRematch}
							disabled={rematchPending}
							className='w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand py-3 px-6 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60'
							style={{ boxShadow: "var(--shadow-brand)" }}
						>
							{rematchPending ? "Starting…" : "Play Again Together"}
						</button>
						<Link
							href='/games'
							className='w-full inline-flex items-center justify-center gap-2 rounded-xl bg-surface-secondary py-3 px-6 text-sm font-semibold text-text-primary hover:bg-surface-secondary/80 transition-colors border border-surface-border'
						>
							Back to Games
						</Link>
					</div>
				</div>
			</div>
		</div>
	);
}

export const GameCompleteModal = memo(GameCompleteModalComponent);
