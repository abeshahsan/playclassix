import { memo, useState } from "react";
import { TicTacToeCell, TicTacToeMark } from "@/features/tic-tac-toe/types";
import { Mark } from "./mark";
import styles from "./draw-in.module.css";

interface BoardProps {
	board: TicTacToeCell[];
	winLine: number[] | null;
	round: number;
	/** This player's mark: shown faintly on an empty square under the pointer. */
	myMark: TicTacToeMark | null;
	/** The opponent's latest move, marked so you see what changed; null when there's nothing to point out. */
	lastMove: number | null;
	/** True when this player may place a mark now. */
	canPlay: boolean;
	onPlay: (cell: number) => void;
}

function cellLabel(index: number, cell: TicTacToeCell, isLastMove: boolean) {
	const label = `Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}: ${cell ?? "empty"}`;
	return isLastMove ? `${label}, last move` : label;
}

/** Centre of a cell in the 300×300 space of the win-line overlay. */
const centre = (index: number) => ({ x: (index % 3) * 100 + 50, y: Math.floor(index / 3) * 100 + 50 });

/** Classic # grid: the gaps between cells are the lines. */
function BoardComponent({ board, winLine, round, myMark, lastMove, canPlay, onPlay }: BoardProps) {
	// What was on the board when this screen opened. Those marks (and a win line already there) appear
	// without the draw-in; only what is played while watching animates.
	const [atLoad] = useState(() => ({ round, board, winLine }));
	const seenAtLoad = (index: number) => round === atLoad.round && atLoad.board[index] === board[index];
	const winMark = winLine ? board[winLine[0]] : null;

	return (
		<div className='relative'>
			<div
				className='grid grid-cols-3 gap-1.5 bg-surface-border rounded-2xl overflow-hidden w-full'
				role='grid'
				aria-label='Tic Tac Toe board'
			>
				{board.map((cell, index) => {
					const open = canPlay && cell === null;
					const inWinLine = winLine?.includes(index) ?? false;
					// After a win, fade every mark that isn't part of the line so the line reads at a glance.
					const faded = !!winLine && !inWinLine;
					const isLastMove = lastMove === index && cell !== null;
					return (
						<button
							key={index}
							type='button'
							data-cell={index}
							data-last-move={isLastMove || undefined}
							aria-label={cellLabel(index, cell, isLastMove)}
							disabled={!open}
							onClick={() => onPlay(index)}
							className={`group relative aspect-square flex items-center justify-center p-[18%] transition-colors ${
								inWinLine ? "bg-(--success)/20" : "bg-surface"
							} ${open ? "cursor-pointer hover:bg-surface-hover" : "cursor-default"} focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring`}
						>
							{cell && (
								<Mark
									mark={cell}
									animate={!seenAtLoad(index)}
									className={`w-full h-full transition-opacity ${faded ? "opacity-30" : ""}`}
								/>
							)}
							{/* Preview of your mark under the pointer. `hover:` only applies on devices that can hover. */}
							{open && myMark && (
								<Mark
									mark={myMark}
									className='w-full h-full opacity-0 group-hover:opacity-25 transition-opacity'
								/>
							)}
							{isLastMove && (
								<span
									className='absolute bottom-[8%] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-text-tertiary'
									aria-hidden
								/>
							)}
						</button>
					);
				})}
			</div>

			{winLine && winMark && (
				<WinLine
					from={winLine[0]}
					to={winLine[2]}
					mark={winMark}
					animate={!(round === atLoad.round && atLoad.winLine)}
				/>
			)}
		</div>
	);
}

/** The classic stroke through the three winning marks, in the winner's colour. */
function WinLine({ from, to, mark, animate }: { from: number; to: number; mark: TicTacToeMark; animate: boolean }) {
	const a = centre(from);
	const b = centre(to);
	// Reach a little past the outer two centres, toward the cell edges.
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const length = Math.hypot(dx, dy);
	const ux = (dx / length) * 32;
	const uy = (dy / length) * 32;

	return (
		<svg
			viewBox='0 0 300 300'
			className={`pointer-events-none absolute inset-0 h-full w-full ${mark === "X" ? "text-brand" : "text-accent"}`}
			aria-hidden='true'
			data-win-line
		>
			<line
				x1={a.x - ux}
				y1={a.y - uy}
				x2={b.x + ux}
				y2={b.y + uy}
				stroke='currentColor'
				strokeWidth={9}
				strokeLinecap='round'
				pathLength={1}
				className={animate ? styles.draw : undefined}
				style={animate ? ({ "--draw-duration": "320ms" } as React.CSSProperties) : undefined}
			/>
		</svg>
	);
}

export const Board = memo(BoardComponent);
