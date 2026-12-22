import { Panel } from "./panel";

export function LoadingGame() {
	return (
		<Panel>
			<div className='flex flex-col items-center gap-4'>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src='/assets/logos/logo-icon-only-128.png'
					alt=''
					className='w-16 h-16 rounded-xl'
				/>
				<div className='h-10 w-10 border-4 border-spinner border-t-transparent rounded-full animate-spin' />
				<p className='text-lg font-semibold text-text-secondary'>Loading game…</p>
			</div>
		</Panel>
	);
}
