/** One blank per letter of the word, a gap between its parts, and the first letter once it's known. */
export function LetterSlots({ letters, firstLetter }: { letters: number[]; firstLetter: string | null }) {
	const count = letters.map((n) => (n === 1 ? "1 letter" : `${n} letters`)).join(", then ");
	return (
		<p
			className='flex h-8 items-end justify-center gap-4'
			data-slots
		>
			{letters.map((length, part) => (
				<span
					key={part}
					className='flex gap-1'
					aria-hidden='true'
				>
					{Array.from({ length }, (_, i) => (
						<span
							key={i}
							className='flex h-7 w-4 items-end justify-center border-b-2 border-text-secondary pb-0.5 text-xl font-semibold leading-none text-text-primary sm:w-5'
							data-slot
						>
							{part + i === 0 && firstLetter}
						</span>
					))}
				</span>
			))}
			<span className='sr-only'>{`${count}${firstLetter ? `. Starts with ${firstLetter}` : ""}`}</span>
		</p>
	);
}
