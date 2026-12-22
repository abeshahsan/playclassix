import { drawnSoFar, sizeOf } from "@/features/guess-the-drawing/engine/replay";
import { ReceivedReply, useDrawnPart } from "@/features/guess-the-drawing/hooks";
import { Sketch } from "@/features/guess-the-drawing/types";

const PADDING = 6;

interface SketchViewProps {
	sketch: Sketch;
	/** How much of it is drawn, 0 to 1. */
	part?: number;
	/** Width and height of the whole sketch, when `sketch` is only the start of it. */
	size?: [number, number];
	/** What a screen reader says; without it the sketch is skipped. */
	label?: string;
	/** On-screen line width in pixels, whatever the size. */
	lineWidth?: number;
	className?: string;
}

/** A sketch as large as fits in the box that `className` gives it. */
export function SketchView({ sketch, part = 1, size, label, lineWidth = 3.5, className = "" }: SketchViewProps) {
	const [width, height] = size ?? sizeOf(sketch);

	return (
		<svg
			viewBox={`${-PADDING} ${-PADDING} ${width + PADDING * 2} ${height + PADDING * 2}`}
			className={`text-text-primary ${className}`}
			fill='none'
			stroke='currentColor'
			strokeWidth={lineWidth}
			strokeLinecap='round'
			strokeLinejoin='round'
			{...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
			data-sketch
		>
			{drawnSoFar(sketch, part).map((line, i) => (
				<polyline
					key={i}
					points={line.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
					vectorEffect='non-scaling-stroke'
				/>
			))}
		</svg>
	);
}

/** The current round's sketch, drawing itself while the round is on. */
export function LiveSketch({ data }: { data: ReceivedReply }) {
	const { round } = data.game;
	return (
		<SketchView
			sketch={round.sketch}
			part={useDrawnPart(data)}
			size={round.size}
			label={round.word ? `Drawing of ${round.word}` : "The drawing to guess"}
			// Low enough on a phone that the guess box stays in view above the keyboard.
			className='h-44 w-full sm:h-72'
		/>
	);
}
