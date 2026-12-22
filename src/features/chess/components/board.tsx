import { memo, useMemo, useRef, useState } from "react";
import { ChessColor, ChessMoveParams, ChessPromotion } from "@/features/chess/types";
import { ChessPosition, squareAt } from "@/features/chess/engine";
import { Piece, PIECE_NAME } from "./piece";
import styles from "./chess.module.css";

const PROMOTIONS: ChessPromotion[] = ["q", "r", "b", "n"];

/** How far the pointer travels before a press becomes a drag. */
const DRAG_START_PX = 6;

const indexOf = (square: string) => (8 - Number(square[1])) * 8 + square.charCodeAt(0) - 97;

interface BoardProps {
	position: ChessPosition;
	/** The side at the bottom: your own colour. */
	view: ChessColor;
	round: number;
	/** Number of moves played this round. */
	ply: number;
	/** Latest move as stored ("e2e4"), or null at the start. */
	lastMove: string | null;
	canPlay: boolean;
	onPlay: (move: ChessMoveParams) => void;
}

/** Squares the latest move brought a piece to, with where it came from. Castling moves two pieces. */
function arrivals(lastMove: string, position: ChessPosition): Map<string, string> {
	const from = lastMove.slice(0, 2);
	const to = lastMove.slice(2, 4);
	const moved = new Map([[to, from]]);
	const files = to.charCodeAt(0) - from.charCodeAt(0);
	if (position.board[indexOf(to)]?.type === "k" && Math.abs(files) === 2) {
		const rank = to[1];
		moved.set((files > 0 ? "f" : "d") + rank, (files > 0 ? "h" : "a") + rank);
	}
	return moved;
}

/**
 * Press a piece and then a square, or drag the piece there. The squares it can go to carry green dots;
 * a pawn on the last rank asks what it becomes. By keyboard: Tab enters the board once, arrows move between
 * squares, Enter presses one, Escape lets go of a piece.
 */
function BoardComponent({ position, view, round, ply, lastMove, canPlay, onPlay }: BoardProps) {
	const [picked, setPicked] = useState<{ from: string; to?: string; round: number; ply: number } | null>(null);
	// A pick belongs to the position it was made in; once the board changes it no longer counts.
	const pick = canPlay && picked?.round === round && picked.ply === ply ? picked : null;

	// Slide only when the round has just moved forward on this screen: not on load, on a new round, or when a
	// failed move is taken back. A piece dropped by hand is already where it should be.
	const [dropped, setDropped] = useState<{ round: number; ply: number } | null>(null);
	const [shown, setShown] = useState({ round, ply, slide: false });
	if (shown.round !== round || shown.ply !== ply) {
		const byHand = dropped?.round === round && dropped.ply === ply;
		setShown({ round, ply, slide: round === shown.round && ply > shown.ply && !byHand });
	}
	const sliding = useMemo(
		() => (shown.slide && lastMove ? arrivals(lastMove, position) : null),
		[shown.slide, lastMove, position],
	);

	const targets = useMemo(
		() => new Set(position.legalMoves.filter((m) => m.from === pick?.from).map((m) => m.to)),
		[position, pick?.from],
	);
	const movable = useMemo(() => new Set(position.legalMoves.map((m) => m.from)), [position]);
	const squares = useMemo(() => {
		const order = Array.from({ length: 64 }, (_, i) => i);
		return view === "white" ? order : order.reverse();
	}, [view]);

	const grid = useRef<HTMLDivElement>(null);
	/** The one square Tab stops at: the last one visited, at first the king's pawn. */
	const [cursor, setCursor] = useState<string | null>(null);
	const tabStop = cursor ?? (view === "white" ? "e2" : "e7");

	const focusSquare = (square: string) =>
		grid.current?.querySelector<HTMLElement>(`[data-square="${square}"]`)?.focus();

	function keyDown(e: React.KeyboardEvent) {
		if (e.ctrlKey || e.altKey || e.metaKey) return;
		if (e.key === "Escape") return setPicked(null);
		const square = (e.target as HTMLElement).dataset.square;
		if (!square) return;
		const cell = squares.indexOf(indexOf(square));
		const column = cell % 8;
		const row = Math.floor(cell / 8);
		const next: Record<string, [number, number]> = {
			ArrowLeft: [row, column - 1],
			ArrowRight: [row, column + 1],
			ArrowUp: [row - 1, column],
			ArrowDown: [row + 1, column],
			Home: [row, 0],
			End: [row, 7],
		};
		if (!Object.hasOwn(next, e.key)) return;
		// Also at the edge of the board: the page must not scroll away under the player.
		e.preventDefault();
		const [toRow, toColumn] = next[e.key];
		if (toRow < 0 || toRow > 7 || toColumn < 0 || toColumn > 7) return;
		focusSquare(squareAt(squares[toRow * 8 + toColumn]));
	}

	/** Closes the promotion chooser and puts the keyboard back on the board. */
	function closeChooser(square: string) {
		setPicked(null);
		focusSquare(square);
	}

	/** The press in progress. `piece` is set once it has become a drag. */
	const drag = useRef<{ from: string; pointer: number; x: number; y: number; piece: HTMLElement | null } | null>(null);
	/** The browser sends a click after a drag; that one must not count as a press. */
	const ignoreClick = useRef(false);

	/** Makes the move if it is legal, asking first what a pawn on the last rank becomes. */
	function go(from: string, to: string, byHand: boolean): boolean {
		const moves = position.legalMoves.filter((m) => m.from === from && m.to === to);
		if (!canPlay || !moves.length) return false;
		if (moves[0].promotion) {
			setPicked({ from, to, round, ply });
			return true;
		}
		setPicked(null);
		if (byHand) setDropped({ round, ply: ply + 1 });
		onPlay({ from, to, round, ply });
		return true;
	}

	function press(square: string) {
		if (ignoreClick.current || !canPlay) return;
		if (pick && go(pick.from, square, false)) return;
		// Press the picked piece again, or anywhere it can't go, to let go of it.
		setPicked(movable.has(square) && square !== pick?.from ? { from: square, round, ply } : null);
	}

	function pointerDown(e: React.PointerEvent) {
		ignoreClick.current = false;
		const square = (e.target as Element).closest<HTMLElement>("[data-square]")?.dataset.square;
		if (!e.isPrimary || e.button !== 0 || !canPlay || !square || !movable.has(square)) return;
		drag.current = { from: square, pointer: e.pointerId, x: e.clientX, y: e.clientY, piece: null };
	}

	function pointerMove(e: React.PointerEvent) {
		const d = drag.current;
		if (!d || d.pointer !== e.pointerId) return;
		const dx = e.clientX - d.x;
		const dy = e.clientY - d.y;
		if (!d.piece) {
			if (Math.hypot(dx, dy) < DRAG_START_PX) return;
			d.piece = grid.current?.querySelector<HTMLElement>(`[data-square="${d.from}"] [data-body]`) ?? null;
			if (!d.piece) return;
			// Keep getting the pointer when it leaves the board.
			grid.current?.setPointerCapture(e.pointerId);
			d.piece.style.zIndex = "20";
			setPicked({ from: d.from, round, ply });
		}
		// Straight to the element: redrawing 64 squares for every pointer step would lag on a phone.
		d.piece.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
	}

	function pointerEnd(e: React.PointerEvent) {
		const d = drag.current;
		if (!d || d.pointer !== e.pointerId) return;
		drag.current = null;
		if (!d.piece) return;
		d.piece.style.transform = "";
		d.piece.style.zIndex = "";
		ignoreClick.current = true;
		setTimeout(() => (ignoreClick.current = false));
		if (e.type !== "pointerup" || !grid.current) return;

		const box = grid.current.getBoundingClientRect();
		const column = Math.floor(((e.clientX - box.left) / box.width) * 8);
		const row = Math.floor(((e.clientY - box.top) / box.height) * 8);
		if (column < 0 || column > 7 || row < 0 || row > 7) return;
		// Dropped where it can't go: it snaps back and stays picked.
		go(d.from, squareAt(squares[row * 8 + column]), true);
	}

	return (
		<div className='relative'>
			<div
				ref={grid}
				className='grid grid-cols-8 overflow-hidden rounded-lg select-none'
				role='group'
				aria-label='Chess board'
				onKeyDown={keyDown}
				onPointerDown={pointerDown}
				onPointerMove={pointerMove}
				onPointerUp={pointerEnd}
				onPointerCancel={pointerEnd}
			>
				{squares.map((index, cell) => {
					const square = squareAt(index);
					const piece = position.board[index];
					const dark = (index + Math.floor(index / 8)) % 2 === 1;
					const isTarget = targets.has(square);
					const isPicked = pick?.from === square;
					const inCheck = position.check && piece?.type === "k" && piece.color === position.turn;
					const isLast = !!lastMove && (lastMove.startsWith(square) || lastMove.slice(2, 4) === square);
					const cameFrom = sliding?.get(square);
					const start = cameFrom ? squares.indexOf(indexOf(cameFrom)) : cell;
					const label = [
						square,
						piece ? `${piece.color} ${PIECE_NAME[piece.type]}` : "empty",
						inCheck && "in check",
						isLast && "last move",
						isTarget && "can move here",
					];
					const canGrab = canPlay && movable.has(square);
					return (
						<button
							key={square}
							type='button'
							data-square={square}
							data-piece={piece ? `${piece.color[0]}${piece.type}` : undefined}
							data-target={isTarget || undefined}
							data-check={inCheck || undefined}
							data-last-move={isLast || undefined}
							aria-label={label.filter(Boolean).join(", ")}
							aria-pressed={isPicked}
							// Not `disabled`: that would throw the keyboard off the board after every move.
							aria-disabled={!canPlay}
							tabIndex={square === tabStop ? 0 : -1}
							onFocus={() => setCursor(square)}
							onClick={() => press(square)}
							className={`relative flex aspect-square items-center justify-center ${dark ? "bg-[#a59bdc]" : "bg-[#eeebfb]"} ${
								// touch-none: a finger on a movable piece drags it; anywhere else it still scrolls the page.
								canGrab ? "cursor-grab touch-none"
								: isTarget ? "cursor-pointer"
								: "cursor-default"
							} focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#2a2440]`}
						>
							{inCheck && <span className='absolute inset-0 bg-[#ef4444]/70' />}
							{isPicked && <span className='absolute inset-0 bg-[#16a34a]/40' />}
							{isLast && <span className='absolute inset-0 border-[length:max(2px,0.5cqw)] border-[#5a4bd4]' />}
							{cell % 8 === 0 && <Coordinate className='left-[5%] top-[3%]'>{square[1]}</Coordinate>}
							{cell >= 56 && <Coordinate className='bottom-[3%] right-[6%]'>{square[0]}</Coordinate>}
							{isTarget && (
								<span
									className={`absolute rounded-full bg-[#16a34a] ${piece ? "inset-[5%] opacity-70" : "inset-[35%] opacity-85"}`}
								/>
							)}
							{piece && (
								<span
									// A new key per move, so two slides onto the same square both play.
									key={cameFrom ? `${round}-${ply}` : "still"}
									data-body
									className={`absolute inset-0 flex items-center justify-center ${cameFrom ? styles.slide : ""}`}
									style={
										cameFrom ?
											({
												"--dx": (start % 8) - (cell % 8),
												"--dy": Math.floor(start / 8) - Math.floor(cell / 8),
											} as React.CSSProperties)
										:	undefined
									}
								>
									<Piece
										piece={piece}
										className='h-[88%] w-[88%]'
									/>
								</span>
							)}
						</button>
					);
				})}
			</div>

			{pick?.to && (
				<div
					className='absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-lg bg-(--bg-overlay)'
					role='dialog'
					aria-label='Choose a piece for the pawn'
					onKeyDown={(e) => e.key === "Escape" && closeChooser(pick.from)}
				>
					<div className='flex gap-1 rounded-xl bg-[#eeebfb] p-2'>
						{PROMOTIONS.map((promotion, i) => (
							<button
								key={promotion}
								type='button'
								autoFocus={i === 0}
								aria-label={PIECE_NAME[promotion]}
								onClick={() => {
									closeChooser(pick.to!);
									onPlay({ from: pick.from, to: pick.to!, promotion, round, ply });
								}}
								className='rounded-lg p-1 hover:bg-[#a59bdc] focus-visible:outline-3 focus-visible:outline-[#2a2440]'
							>
								<Piece
									piece={{ type: promotion, color: view }}
									className='h-12 w-12'
								/>
							</button>
						))}
					</div>
					<button
						type='button'
						onClick={() => closeChooser(pick.from)}
						className='rounded-lg px-4 py-2 text-sm font-semibold text-white hover:underline'
					>
						Cancel
					</button>
				</div>
			)}
		</div>
	);
}

/** A file letter or rank number in the corner of an edge square. */
function Coordinate({ className, children }: { className: string; children: string }) {
	return (
		<span
			className={`absolute text-[clamp(9px,2.1cqw,16px)] font-semibold leading-none text-[#2a2440]/75 ${className}`}
			aria-hidden
		>
			{children}
		</span>
	);
}

export const Board = memo(BoardComponent);
