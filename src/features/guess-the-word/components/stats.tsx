import { GuessTheWordStats } from "@/features/guess-the-word/types";

/** The player's record: four numbers, then how many guesses their wins took. `highlight` = this game's row (1–6). */
export function Stats({ stats, highlight }: { stats: GuessTheWordStats; highlight: number | null }) {
	const winRate = stats.played ? Math.round((stats.won / stats.played) * 100) : 0;
	const numbers = [
		{ label: "Played", value: stats.played },
		{ label: "Win %", value: winRate },
		{ label: "Current streak", value: stats.currentStreak },
		{ label: "Best streak", value: stats.maxStreak },
	];
	const most = Math.max(1, ...stats.distribution);

	return (
		<section
			className='space-y-4'
			aria-label='Your stats'
			data-stats
		>
			<dl className='grid grid-cols-4 gap-2 text-center'>
				{numbers.map(({ label, value }) => (
					<div
						key={label}
						className='flex flex-col-reverse'
					>
						<dt className='text-xs leading-tight text-text-secondary'>{label}</dt>
						<dd className='text-2xl font-bold text-text-primary'>{value}</dd>
					</div>
				))}
			</dl>

			<div className='space-y-2'>
				<h3 className='text-sm font-semibold text-text-primary'>Wins by number of guesses</h3>
				<ol className='space-y-1.5'>
					{stats.distribution.map((count, i) => {
						const guesses = i + 1;
						const mine = highlight === guesses;
						return (
							<li
								key={guesses}
								className='flex items-center gap-2 text-sm'
								data-guesses={guesses}
								data-highlight={mine || undefined}
							>
								<span
									className='w-3 text-right tabular-nums text-text-secondary'
									aria-hidden='true'
								>
									{guesses}
								</span>
								<span
									className='flex flex-1 items-center gap-2'
									aria-hidden='true'
								>
									{/* At least a sliver, so a zero still shows where its bar would be. */}
									<span
										className={`h-2 rounded-r ${mine ? "bg-brand" : "bg-surface-border"}`}
										style={{ width: `max(0.25rem, ${(count / most) * 100}%)` }}
									/>
								</span>
								<span
									className={`w-6 tabular-nums ${mine ? "font-semibold text-text-primary" : "text-text-secondary"}`}
									aria-hidden='true'
								>
									{count}
								</span>
								<span className='sr-only'>
									{`${guesses} ${guesses === 1 ? "guess" : "guesses"}: ${count} ${count === 1 ? "win" : "wins"}${mine ? ", this game" : ""}`}
								</span>
							</li>
						);
					})}
				</ol>
			</div>
		</section>
	);
}
