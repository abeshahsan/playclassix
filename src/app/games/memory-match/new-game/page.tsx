"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GameCreationLoading, NewGameForm, Problem } from "@/features/memory-match/components";
import { useCreateMemoryMatchGame } from "@/features/memory-match/hooks";
import { MemoryMatchGameDifficulty } from "@/features/memory-match/types";

export default function NewMemoryMatchGamePage() {
	const router = useRouter();
	const [difficulty, setDifficulty] = useState<MemoryMatchGameDifficulty>("medium");
	const create = useCreateMemoryMatchGame();

	function start() {
		create.mutate(difficulty, {
			onSuccess: (game) => router.push(`/games/memory-match/${game.gameId}`),
		});
	}

	return (
		<main className='flex items-center justify-center min-h-screen bg-bg-primary'>
			<div
				className='w-full max-w-md p-8 bg-surface backdrop-blur-sm rounded-2xl border border-surface-border mx-4 text-center'
				style={{ boxShadow: "var(--shadow-xl)" }}
			>
				{/* Stays on "Setting up" after success too, while the router moves to the game. */}
				{create.isPending || create.isSuccess ?
					<GameCreationLoading />
				: create.isError ?
					<Problem
						text={`Couldn't create the game. ${create.error.message}`}
						action={{ label: "Try again", onClick: start }}
					/>
				:	<NewGameForm
						difficulty={difficulty}
						onDifficultyChange={setDifficulty}
						onStartGame={start}
					/>
				}
			</div>
		</main>
	);
}
