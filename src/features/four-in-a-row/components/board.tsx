import { memo, useState } from "react";
import { FourInARowCell, FourInARowDisc } from "@/features/four-in-a-row/types";
import { COLUMNS, ROWS, cellAt, columnOf, landingRow, rowOf } from "@/features/four-in-a-row/engine";
import { Disc, DISC_NAME } from "./disc";
import styles from "./board.module.css";

interface BoardProps {
	board: FourInARowCell[];
	winLine: number[] | null;
	round: number;
	/** This player's disc: shown faintly where it would land in the column under the pointer. */
	myDisc: FourInARowDisc | null;
	/** The opponent's latest disc, marked so you see what changed; null when there's nothing to point out. */
	lastMove: number | null;
	/** True when this player may drop a disc now. */
	canPlay: boolean;
	onPlay: (column: number) => void;
}

/** What a screen reader hears for a column: its discs from the bottom up, then how much room is left. */
function columnLabel(board: FourInARowCell[], column: number, lastMove: number | null) {
	const discs: string[] = [];
	for (let row = ROWS - 1; row >= 0; row--) {
		const cell = board[cellAt(row, column)];
		if (!cell) break;
		discs.push(lastMove === cellAt(row, column) ? `${DISC_NAME[cell]} (last move)` : DISC_NAME[cell]);
	}
	const free = ROWS - discs.length;
	const room = free === 0 ? "full" : `${free} free`;
	return `Column ${column + 1}: ${discs.length ? `${discs.join(", ")}, ` : ""}${room}`;
}

/** Centre of a cell in the 700×600 space of the win-line overlay (one cell = 100 units, no gaps). */
const centre = (cell: number) => ({ x: columnOf(cell) * 100 + 50, y: rowOf(cell) * 100 + 50 });

/** Seven columns of six slots. Each column is one button: you pick a column, the disc falls to the lowest free slot. */
function BoardComponent({ board, winLine, round, myDisc, lastMove, canPlay, onPlay }: BoardProps) {
	// What was on the board when this screen opened. Those discs (and a win line already there) appear
	// without the drop; only what is played while watching animates.
	const [atLoad] = useState(() => ({ round, board, winLine }));
	const seenAtLoad = (cell: number) => round === atLoad.round && atLoad.board[cell] === board[cell];

	return (
		<div className='rounded-2xl bg-surface-border p-1.5'>
			{/* overflow-hidden: a dropping disc appears from the top edge of the board, not over the players above. */}
			<div className='relative overflow-hidden rounded-xl'>
				<div
					className='grid grid-cols-7'
					role='group'
					aria-label='Four in a Row board'
				>
					{Array.from({ length: COLUMNS }, (_, column) => {
						const landing = landingRow(board, column);
						const open = canPlay && landing >= 0;
						return (
							<button
								key={column}
								type='button'
								data-column={column}
								aria-label={columnLabel(board, column, lastMove)}
								disabled={!open}
								onClick={() => onPlay(column)}
								className={`group flex flex-col rounded-lg transition-colors ${
									open ? "cursor-pointer hover:bg-surface-hover" : "cursor-default"
								} focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring`}
							>
								{Array.from({ length: ROWS }, (_, row) => {
									const index = cellAt(row, column);
									const cell = board[index];
									const inWinLine = winLine?.includes(index) ?? false;
									// After a win, fade every disc that isn't part of the run so the run reads at a glance.
									const faded = !!winLine && !inWinLine;
									const isLastMove = lastMove === index && cell !== null;
									const animate = cell !== null && !seenAtLoad(index);
									return (
										<span
											key={row}
											data-cell={index}
											data-disc={cell ?? undefined}
											data-last-move={isLastMove || undefined}
											className='relative block aspect-square w-full'
										>
											{/* The empty slot. */}
											<span className='absolute inset-[8%] rounded-full bg-surface shadow-inner' />
											{cell && (
												<span
													className={`absolute inset-[8%] ${animate ? styles.drop : ""}`}
													style={animate ? ({ "--drop-rows": row + 1 } as React.CSSProperties) : undefined}
												>
													<Disc
														disc={cell}
														className={`block h-full w-full transition-opacity ${faded ? "opacity-30" : ""}`}
													/>
												</span>
											)}
											{/* Where your disc would land. `hover:` only applies on devices that can hover. */}
											{open && myDisc && row === landing && (
												<Disc
													disc={myDisc}
													className='absolute inset-[8%] opacity-0 group-hover:opacity-30 transition-opacity'
												/>
											)}
											{isLastMove && (
												<span
													className='absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface'
													aria-hidden
												/>
											)}
										</span>
									);
								})}
							</button>
						);
					})}
				</div>

				{winLine && (
					<WinLine
						from={winLine[0]}
						to={winLine[winLine.length - 1]}
						animate={!(round === atLoad.round && atLoad.winLine)}
					/>
				)}
			</div>
		</div>
	);
}

/** A stroke through the winning run. In the text colour, since the winner's colour would vanish on their own discs. */
function WinLine({ from, to, animate }: { from: number; to: number; animate: boolean }) {
	const a = centre(from);
	const b = centre(to);
	// Reach a little past the outer two centres, toward the slot edges.
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const length = Math.hypot(dx, dy);
	const ux = (dx / length) * 30;
	const uy = (dy / length) * 30;

	return (
		<svg
			viewBox={`0 0 ${COLUMNS * 100} ${ROWS * 100}`}
			className='pointer-events-none absolute inset-0 h-full w-full text-text-primary'
			aria-hidden='true'
			data-win-line
		>
			<line
				x1={a.x - ux}
				y1={a.y - uy}
				x2={b.x + ux}
				y2={b.y + uy}
				stroke='currentColor'
				strokeOpacity={0.75}
				strokeWidth={14}
				strokeLinecap='round'
				pathLength={1}
				className={animate ? styles.draw : undefined}
				style={animate ? ({ "--draw-duration": "320ms" } as React.CSSProperties) : undefined}
			/>
		</svg>
	);
}

export const Board = memo(BoardComponent);
