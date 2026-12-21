"use client";

import { useRouter } from "next/navigation";
import { FiPlay, FiRefreshCw } from "react-icons/fi";
import { GameFrame, Legend, Tile } from "@/features/guess-the-word/components";
import { useStartGuessTheWord } from "@/features/guess-the-word/hooks";
import { LetterMark } from "@/features/guess-the-word/types";

// A sample guess for the explanation: "SLATE" against a word with S in place, A elsewhere, and no L, T or E.
const SAMPLE: { letter: string; mark: LetterMark }[] = [
	{ letter: "s", mark: "correct" },
	{ letter: "l", mark: "absent" },
	{ letter: "a", mark: "present" },
	{ letter: "t", mark: "absent" },
	{ letter: "e", mark: "absent" },
];

export default function NewGuessTheWordGamePage() {
	const router = useRouter();
	const start = useStartGuessTheWord();
	// Stays busy after success too, while the router moves to the game.
	const busy = start.isPending || start.isSuccess;

	function play() {
		start.mutate(undefined, {
			onSuccess: ({ game }) => router.push(`/games/guess-the-word/${game.gameId}`),
		});
	}

	return (
		<GameFrame>
			<div className='flex flex-col items-center gap-6 py-4 text-center'>
				<div className='space-y-2'>
					<h2 className='text-2xl font-bold text-text-primary'>New game</h2>
					<p className='text-text-secondary'>
						Find the hidden five-letter word in six guesses. Each guess must be a real word. After each one, the letters
						show how close you are.
					</p>
				</div>

				<div className='w-full max-w-[16rem] space-y-3'>
					<div
						className='grid grid-cols-5 gap-1.5'
						aria-hidden='true'
					>
						{SAMPLE.map(({ letter, mark }, i) => (
							<Tile
								key={i}
								letter={letter}
								mark={mark}
							/>
						))}
					</div>
					<p className='sr-only'>
						Example: guessing SLATE. S is in the right spot, A is in the word but in the wrong spot, and L, T and E
						are not in the word.
					</p>
					<Legend />
				</div>

				{start.isError && (
					<p
						className='text-sm font-medium text-danger'
						role='alert'
					>
						Couldn&apos;t start the game. {start.error.message}
					</p>
				)}

				<button
					type='button'
					onClick={play}
					disabled={busy}
					className='inline-flex items-center gap-2 rounded-xl bg-brand px-8 py-3 font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60'
					style={{ boxShadow: "var(--shadow-brand)" }}
				>
					{start.isError ?
						<FiRefreshCw className='h-5 w-5' />
					:	<FiPlay className='h-5 w-5' />}
					{busy ? "Starting…" : start.isError ? "Try again" : "Start game"}
				</button>
			</div>
		</GameFrame>
	);
}
