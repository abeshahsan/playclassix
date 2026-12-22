import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";

/** Full-screen frame for every Four in a Row screen (a little wider than Tic Tac Toe's, for seven columns): title row on the game background, content in one panel. */
export function GameFrame({ children }: { children: React.ReactNode }) {
	return (
		<div
			className='min-h-screen bg-bg-primary px-3 py-4 sm:px-4 sm:py-8'
			style={{
				backgroundImage: "url(/assets/ui/game-bg-tile-800.webp)",
				backgroundSize: "400px 400px",
				backgroundRepeat: "repeat",
			}}
		>
			<div className='mx-auto max-w-md'>
				<div className='mb-4 flex items-center justify-between'>
					<div className='flex items-center gap-2'>
						{/* eslint-disable-next-line @next/next/no-img-element */}
						<img
							src='/assets/logos/logo-icon-only-64.png'
							alt=''
							className='h-7 w-7 rounded-md'
						/>
						<h1 className='text-xl font-bold text-white'>Four in a Row</h1>
					</div>
					<Link
						href='/games'
						className='inline-flex items-center gap-1 text-sm font-medium text-white/80 hover:text-white transition-colors'
					>
						<FiArrowLeft className='h-4 w-4' />
						Games
					</Link>
				</div>

				<main
					className='rounded-2xl border border-surface-border bg-surface p-4 sm:p-6'
					style={{ boxShadow: "var(--shadow-xl)" }}
				>
					{children}
				</main>
			</div>
		</div>
	);
}
