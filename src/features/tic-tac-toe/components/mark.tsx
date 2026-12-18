import { TicTacToeMark } from "@/features/tic-tac-toe/types";
import styles from "./draw-in.module.css";

/**
 * X in the brand colour, O in the accent colour. Drawn as SVG so it scales with the cell.
 * `animate` draws the strokes in (a mark just placed); off for marks already there when the page loaded.
 */
export function Mark({
	mark,
	className = "",
	animate = false,
}: {
	mark: TicTacToeMark;
	className?: string;
	animate?: boolean;
}) {
	const draw = animate ? styles.draw : undefined;
	return (
		<svg
			viewBox='0 0 100 100'
			className={`${mark === "X" ? "text-brand" : "text-accent"} ${className}`}
			fill='none'
			stroke='currentColor'
			strokeWidth={12}
			strokeLinecap='round'
			aria-hidden='true'
		>
			{mark === "X" ?
				// One path, so the two strokes draw one after the other, like a hand would.
				<path
					d='M22 22 L78 78 M78 22 L22 78'
					pathLength={1}
					className={draw}
				/>
			:	// Starts at the top and goes clockwise.
				<circle
					cx='50'
					cy='50'
					r='30'
					transform='rotate(-90 50 50)'
					pathLength={1}
					className={draw}
				/>
			}
		</svg>
	);
}
