import { LetterMark } from "@/features/guess-the-word/types";
import styles from "./tile.module.css";

/** Words for each mark, for screen readers and the legend. */
export const MARK_LABEL: Record<LetterMark, string> = {
	correct: "right spot",
	present: "wrong spot",
	absent: "not in the word",
};

export const markClass = (mark: LetterMark) => styles[mark];

/**
 * The shape that goes with a mark, so it doesn't rest on colour alone: a filled dot for the right spot,
 * a ring for the wrong spot, nothing for a letter not in the word.
 */
export function MarkSign({ mark, className = "" }: { mark: LetterMark; className?: string }) {
	if (mark === "absent") return null;
	return (
		<svg
			viewBox='0 0 10 10'
			className={className}
			aria-hidden='true'
		>
			{mark === "correct" ?
				<circle
					cx='5'
					cy='5'
					r='4.5'
					fill='currentColor'
				/>
			:	<circle
					cx='5'
					cy='5'
					r='3.5'
					fill='none'
					stroke='currentColor'
					strokeWidth='2'
				/>
			}
		</svg>
	);
}

/** One square of the board: empty, typed (not sent yet) or marked. */
export function Tile({ letter, mark }: { letter?: string; mark?: LetterMark }) {
	const base = "relative flex aspect-square items-center justify-center rounded-lg text-2xl font-bold uppercase select-none sm:text-3xl";
	if (mark) {
		return (
			<div
				className={`${base} ${markClass(mark)}`}
				data-mark={mark}
				aria-hidden='true'
			>
				{letter}
				<MarkSign
					mark={mark}
					className='absolute right-1.5 top-1.5 h-2 w-2'
				/>
			</div>
		);
	}
	return (
		<div
			className={`${base} border-2 text-text-primary ${letter ? "border-text-tertiary" : "border-surface-border"}`}
			data-mark={letter ? "typed" : "empty"}
			aria-hidden='true'
		>
			{letter}
		</div>
	);
}
