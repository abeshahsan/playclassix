import { ROUND_MS } from "@/features/guess-the-drawing/engine/constants";
import { GuessTheDrawingView } from "@/features/guess-the-drawing/types";

/** From here on the timer turns red. */
const HURRY_MS = 10_000;

/** Which drawing, the time left (number and bar), and the score. */
export function RoundHeader({ game, elapsed }: { game: GuessTheDrawingView; elapsed: number }) {
	const playing = !game.round.outcome;
	const left = ROUND_MS - elapsed;
	const hurry = playing && left <= HURRY_MS;

	return (
		<div className='space-y-2'>
			<div className='grid grid-cols-3 items-baseline text-sm text-text-secondary'>
				<span>
					Drawing {game.round.index + 1} of {game.totalRounds}
				</span>
				<span
					className={`text-center text-lg font-semibold leading-none tabular-nums ${hurry ? "text-danger" : "text-text-primary"}`}
					role='timer'
					data-time
				>
					{playing && `${Math.ceil(left / 1000)} s`}
				</span>
				<span
					className='text-right tabular-nums'
					data-score
				>
					{game.score} {game.score === 1 ? "point" : "points"}
				</span>
			</div>
			<div
				className='h-1 overflow-hidden rounded-full bg-surface-border'
				aria-hidden='true'
			>
				{playing && (
					<div
						className={`h-full rounded-full transition-[width] duration-200 ease-linear ${hurry ? "bg-danger" : "bg-brand"}`}
						style={{ width: `${(left / ROUND_MS) * 100}%` }}
					/>
				)}
			</div>
		</div>
	);
}
