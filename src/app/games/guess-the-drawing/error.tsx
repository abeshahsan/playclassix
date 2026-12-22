"use client";

import { useEffect } from "react";
import Link from "next/link";
import { GameFrame } from "@/features/guess-the-drawing/components";

/** Shown if a Guess the Drawing screen crashes while rendering. The game itself is safe on the server. */
export default function GuessTheDrawingError({ error }: { error: Error & { digest?: string } }) {
	useEffect(() => {
		console.error("[guess-the-drawing] screen crashed", error.digest ?? "", error);
	}, [error]);

	return (
		<GameFrame>
			<div className='flex flex-col items-center gap-5 py-8 text-center'>
				<div className='space-y-2'>
					<h2 className='text-xl font-bold text-text-primary'>Something went wrong</h2>
					<p className='text-text-secondary'>
						The screen hit a problem. The game is saved, so trying again usually brings it back.
					</p>
				</div>
				<div className='flex w-full flex-col gap-2 sm:flex-row'>
					{/* A full reload, not Next's reset(): reset redraws from the same cached game, which may be what crashed. */}
					<button
						type='button'
						onClick={() => window.location.reload()}
						className='flex-1 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors'
					>
						Try again
					</button>
					<Link
						href='/games'
						className='flex-1 inline-flex items-center justify-center rounded-xl border border-surface-border px-6 py-3 text-sm font-semibold text-text-primary hover:bg-surface-hover transition-colors'
					>
						Back to games
					</Link>
				</div>
			</div>
		</GameFrame>
	);
}
