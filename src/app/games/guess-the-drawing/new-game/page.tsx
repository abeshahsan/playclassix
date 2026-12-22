"use client";

import { useRouter } from "next/navigation";
import { FiPlay, FiRefreshCw } from "react-icons/fi";
import { GameFrame, LetterSlots, SketchView } from "@/features/guess-the-drawing/components";
import { ROUND_MS, ROUNDS } from "@/features/guess-the-drawing/engine/constants";
import { useStartGuessTheDrawing } from "@/features/guess-the-drawing/hooks";
import { Sketch } from "@/features/guess-the-drawing/types";

// A sample for the explanation: a house, not quite finished.
const SAMPLE: Sketch = [
	[[0, 62, 128, 190, 255], [104, 52, 0, 55, 108]],
	[[28, 25, 29, 120, 226, 229, 227], [86, 160, 232, 235, 231, 160, 88]],
	[[104, 103, 106], [233, 180, 148]],
	[[106, 128, 150], [148, 145, 149]],
];

const LINK = "underline underline-offset-2 hover:text-text-primary transition-colors";

export default function NewGuessTheDrawingGamePage() {
	const router = useRouter();
	const start = useStartGuessTheDrawing();
	// Stays busy after success too, while the router moves to the game.
	const busy = start.isPending || start.isSuccess;

	function play() {
		start.mutate(undefined, {
			onSuccess: ({ game }) => router.push(`/games/guess-the-drawing/${game.gameId}`),
		});
	}

	return (
		<GameFrame>
			<div className='flex flex-col items-center gap-6 py-4 text-center'>
				<div className='space-y-2'>
					<h2 className='text-2xl font-bold text-text-primary'>New game</h2>
					<p className='text-pretty text-text-secondary'>
						Watch a sketch being drawn and type what it is. There are {ROUNDS} drawings, with {ROUND_MS / 1000} seconds for
						each. The sooner you get it, the more points. Wrong guesses cost nothing.
					</p>
				</div>

				<div
					className='space-y-3'
					aria-hidden='true'
				>
					<SketchView
						sketch={SAMPLE}
						className='mx-auto h-32 w-40'
					/>
					<LetterSlots
						letters={[5]}
						firstLetter='h'
					/>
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

				<p className='text-balance text-xs text-text-secondary'>
					Drawings by players of Google&apos;s Quick, Draw!, from its{" "}
					<a
						href='https://github.com/googlecreativelab/quickdraw-dataset'
						target='_blank'
						rel='noreferrer'
						className={LINK}
					>
						public dataset
					</a>{" "}
					(
					<a
						href='https://creativecommons.org/licenses/by/4.0/'
						target='_blank'
						rel='noreferrer'
						className={LINK}
					>
						CC BY 4.0
					</a>
					).
				</p>
			</div>
		</GameFrame>
	);
}
