"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { FiPlay, FiRefreshCw } from "react-icons/fi";
// From their own files: the index and hooks.ts bring the whole chess engine along.
import { GameFrame } from "@/features/chess/components/game-frame";
import { Piece } from "@/features/chess/components/piece";
import { useCreateChessGame } from "@/features/chess/use-create-game";

export default function NewChessGamePage() {
	const router = useRouter();
	const create = useCreateChessGame();
	// Stays busy after success too, while the router moves to the game.
	const busy = create.isPending || create.isSuccess;

	// Fetch the game page's code (with the chess engine) in the background, so Start game opens it at once.
	// `router.prefetch` doesn't do that: it fetches the route, not its scripts. A failure doesn't matter here.
	useEffect(() => {
		import("../[gameId]/page").catch(() => {});
	}, []);

	function start() {
		create.mutate(undefined, {
			onSuccess: (game) => router.push(`/games/chess/${game.gameId}`),
		});
	}

	return (
		<GameFrame>
			<div className='flex flex-col items-center gap-6 py-4 text-center'>
				<div className='flex items-center gap-3'>
					<Piece
						piece={{ type: "k", color: "white" }}
						className='h-12 w-12'
					/>
					<Piece
						piece={{ type: "k", color: "black" }}
						className='h-12 w-12'
					/>
				</div>
				<div className='space-y-2'>
					<h2 className='text-2xl font-bold text-text-primary'>New game</h2>
					<p className='text-text-secondary'>
						Two players, standard rules, no clock. You play white, your friend plays black.
					</p>
				</div>

				{create.isError && (
					<p
						className='text-sm font-medium text-danger'
						role='alert'
					>
						Couldn&apos;t create the game. {create.error.message}
					</p>
				)}

				<button
					type='button'
					onClick={start}
					disabled={busy}
					className='inline-flex items-center gap-2 rounded-xl bg-brand px-8 py-3 font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60'
					style={{ boxShadow: "var(--shadow-brand)" }}
				>
					{create.isError ?
						<FiRefreshCw className='h-5 w-5' />
					:	<FiPlay className='h-5 w-5' />}
					{busy ? "Creating…" : create.isError ? "Try again" : "Start game"}
				</button>
			</div>
		</GameFrame>
	);
}
