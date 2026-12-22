import { memo, useEffect, useRef, useState } from "react";
import { FiChevronDown } from "react-icons/fi";
import styles from "./chess.module.css";

/** The round's moves in standard notation, newest in view. Beside the board it fills the free space; on upright screens it opens with a button. */
function MoveListComponent({ notation }: { notation: string[] }) {
	const [open, setOpen] = useState(false);
	const list = useRef<HTMLDivElement>(null);

	useEffect(() => {
		// Scrolls the list only, never the page.
		if (list.current) list.current.scrollTop = list.current.scrollHeight;
	}, [notation.length, open]);

	if (notation.length === 0) return null;
	const rows = Array.from({ length: Math.ceil(notation.length / 2) }, (_, i) => notation.slice(i * 2, i * 2 + 2));

	return (
		<div className={styles.moves}>
			<button
				type='button'
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className={`${styles.movesToggle} mx-auto items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-text-secondary hover:text-text-primary transition-colors`}
			>
				Moves
				<FiChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
			</button>
			<div
				ref={list}
				tabIndex={0}
				role='region'
				aria-label='Moves'
				data-moves
				className={`${styles.movesList} ${open ? "" : styles.closed} rounded-lg text-sm focus-visible:outline-2 focus-visible:outline-ring`}
			>
				<ol>
					{rows.map((pair, i) => (
						<li
							key={i}
							className='grid grid-cols-[2.5rem_1fr_1fr] px-2 py-1 tabular-nums'
						>
							<span className='text-text-tertiary'>{i + 1}.</span>
							{pair.map((san, side) => (
								<span
									key={side}
									className={i * 2 + side === notation.length - 1 ? "font-semibold text-text-primary" : "text-text-secondary"}
								>
									{san}
								</span>
							))}
						</li>
					))}
				</ol>
			</div>
		</div>
	);
}

export const MoveList = memo(MoveListComponent);
