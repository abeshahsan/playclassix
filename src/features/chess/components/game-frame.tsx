import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";

/** Full-screen frame for every Chess screen: title row on the game background, content in one panel. */
/** `wide`: as wide as the board layout inside it (see chess.module.css), instead of a fixed panel. */
export function GameFrame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
	return (
		<div
			className='min-h-screen bg-bg-primary px-3 py-4 sm:px-4 sm:py-8'
			style={{
				backgroundImage: "url(/assets/ui/game-bg-tile-800.webp)",
				backgroundSize: "400px 400px",
				backgroundRepeat: "repeat",
			}}
		>
			<div className={`mx-auto ${wide ? "w-fit" : "max-w-md"}`}>
				<div className='mb-4 flex items-center justify-between'>
					<div className='flex items-center gap-2'>
						{/* eslint-disable-next-line @next/next/no-img-element */}
						<img
							src='/assets/logos/logo-icon-only-64.png'
							alt=''
							className='h-7 w-7 rounded-md'
						/>
						<h1 className='text-xl font-bold text-white'>Chess</h1>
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
