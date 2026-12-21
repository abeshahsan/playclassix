import { memo } from "react";
import { GuessRow } from "@/features/guess-the-word/types";
import { MAX_GUESSES, WORD_LENGTH } from "@/features/guess-the-word/engine/constants";
import { MARK_LABEL, Tile } from "./tile";

/** What a screen reader hears for one guess: "Guess 2: CRANE. C right spot, R wrong spot, …". */
function describe(row: GuessRow, index: number) {
	const letters = [...row.word].map((letter, i) => `${letter.toUpperCase()} ${MARK_LABEL[row.marks[i]]}`).join(", ");
	return `Guess ${index + 1}: ${row.word.toUpperCase()}. ${letters}.`;
}

/** Six rows of five: the guesses so far, the word being typed, then empty rows. */
function BoardComponent({ guesses, typing }: { guesses: GuessRow[]; typing: string | null }) {
	const rows: React.ReactNode[] = [];

	for (let r = 0; r < MAX_GUESSES; r++) {
		const row = guesses[r];
		let tiles: React.ReactNode[];
		let label: string;

		if (row) {
			tiles = [...row.word].map((letter, i) => (
				<Tile
					key={i}
					letter={letter}
					mark={row.marks[i]}
				/>
			));
			label = describe(row, r);
		} else {
			// The typing row is the first free one, and only while the game is on.
			const letters = r === guesses.length && typing !== null ? typing : "";
			tiles = Array.from({ length: WORD_LENGTH }, (_, i) => (
				<Tile
					key={i}
					letter={letters[i]}
				/>
			));
			label = letters ? `Typing: ${letters.toUpperCase()}` : `Guess ${r + 1}: empty`;
		}

		rows.push(
			<li
				key={r}
				className='grid grid-cols-5 gap-1.5'
				data-row={r}
			>
				<span className='sr-only'>{label}</span>
				{tiles}
			</li>,
		);
	}

	return (
		<ol
			className='mx-auto grid w-full max-w-[19rem] gap-1.5'
			aria-label='Guesses'
			data-board
		>
			{rows}
		</ol>
	);
}

export const Board = memo(BoardComponent);
