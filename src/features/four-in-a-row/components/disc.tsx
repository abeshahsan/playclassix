import { FourInARowDisc } from "@/features/four-in-a-row/types";

/** Colour names for screen readers and text. They match the colours in `discColour`. */
export const DISC_NAME: Record<FourInARowDisc, string> = { first: "purple", second: "blue" };

/** First player's discs in the brand colour, second player's in the accent colour (the same pair as Tic Tac Toe's X and O). */
export const discColour = (disc: FourInARowDisc) => (disc === "first" ? "text-brand" : "text-accent");

/** A playing disc. Drawn as SVG so it scales with its slot; the inner ring gives it the look of a real disc. */
export function Disc({ disc, className = "", style }: { disc: FourInARowDisc; className?: string; style?: React.CSSProperties }) {
	return (
		<svg
			viewBox='0 0 100 100'
			className={`${discColour(disc)} ${className}`}
			style={style}
			aria-hidden='true'
		>
			<circle
				cx='50'
				cy='50'
				r='48'
				fill='currentColor'
			/>
			<circle
				cx='50'
				cy='50'
				r='33'
				fill='none'
				stroke='black'
				strokeOpacity={0.15}
				strokeWidth={5}
			/>
		</svg>
	);
}
