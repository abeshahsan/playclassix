"use client";

import { useRouter } from "next/navigation";
import { FiPlay, FiRefreshCw } from "react-icons/fi";
import { GameFrame, Mark } from "@/features/tic-tac-toe/components";
import { useCreateTicTacToeGame } from "@/features/tic-tac-toe/hooks";

export default function NewTicTacToeGamePage() {
	const router = useRouter();
	const create = useCreateTicTacToeGame();
	// Stays busy after success too, while the router moves to the game.
	const busy = create.isPending || create.isSuccess;

	function start() {
		create.mutate(undefined, {
			onSuccess: (game) => router.push(`/games/tic-tac-toe/${game.gameId}`),
		});
	}

	return (
		<GameFrame>
			<div className='flex flex-col items-center gap-6 py-4 text-center'>
				<div className='flex items-center gap-3'>
					<Mark
						mark='X'
						className='h-12 w-12'
					/>
					<Mark
						mark='O'
						className='h-12 w-12'
					/>
				</div>
				<div className='space-y-2'>
					<h2 className='text-2xl font-bold text-text-primary'>New game</h2>
					<p className='text-text-secondary'>
						Two players take turns on a 3×3 grid. Three in a row, column or diagonal wins.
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
