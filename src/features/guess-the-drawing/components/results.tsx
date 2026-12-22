import { MAX_POINTS } from "@/features/guess-the-drawing/engine/constants";
import { GuessTheDrawingStats, GuessTheDrawingView } from "@/features/guess-the-drawing/types";
import { SketchView } from "./sketch-view";

/** The end of a game: the score, the drawings with their words and points, and the player's record. */
export function Results({ game, stats }: { game: GuessTheDrawingView; stats: GuessTheDrawingStats | null }) {
	const newBest = !!stats && stats.played > 1 && game.score > 0 && game.score === stats.bestScore;
	const record = stats && [
		{ label: "Games", value: stats.played },
		{ label: "Best score", value: stats.bestScore },
		{ label: "Average", value: Math.round(stats.totalScore / Math.max(1, stats.played)) },
	];

	return (
		<div
			className='space-y-6'
			data-final
		>
			<div className='text-center'>
				<h2 className='text-3xl font-bold tabular-nums text-text-primary'>{game.score} points</h2>
				<p className='mt-1 text-text-secondary'>
					{newBest ? "Your best score" : `out of ${game.totalRounds * MAX_POINTS}`}
				</p>
			</div>

			<ul className='space-y-3'>
				{game.results.map(({ word, sketch, outcome, points }) => (
					<li
						key={word}
						className='flex items-center gap-4'
						data-outcome-of={word}
					>
						<SketchView
							sketch={sketch}
							lineWidth={1.5}
							className='h-10 w-12 shrink-0'
						/>
						<span className='flex-1 font-medium text-text-primary'>{word}</span>
						<span className={`text-sm tabular-nums ${outcome === "guessed" ? "font-semibold text-text-primary" : "text-text-secondary"}`}>
							{outcome === "guessed" ? points : outcome === "skipped" ? "Skipped" : "Time's up"}
						</span>
					</li>
				))}
			</ul>

			{record && (
				<dl
					className='grid grid-cols-3 gap-2 text-center'
					aria-label='Your stats'
					data-stats
				>
					{record.map(({ label, value }) => (
						<div
							key={label}
							className='flex flex-col-reverse'
						>
							<dt className='text-xs text-text-secondary'>{label}</dt>
							<dd className='text-2xl font-bold tabular-nums text-text-primary'>{value}</dd>
						</div>
					))}
				</dl>
			)}
		</div>
	);
}
