/** Card in the middle of the splash background: loading, problems, crash page. */
export function Panel({ children }: { children: React.ReactNode }) {
	return (
		<div className='relative min-h-screen flex items-center justify-center overflow-hidden p-4'>
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img
				src='/assets/splash/loading-bg-1920x1080.png'
				alt=''
				className='absolute inset-0 h-full w-full object-cover -z-10'
				aria-hidden='true'
			/>
			<main
				className='w-full max-w-md bg-surface p-8 rounded-2xl border border-surface-border text-center'
				style={{ boxShadow: "var(--shadow-xl)" }}
			>
				{children}
			</main>
		</div>
	);
}
