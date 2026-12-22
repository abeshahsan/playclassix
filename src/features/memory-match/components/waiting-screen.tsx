import { MemoryMatchView } from "@/features/memory-match/types";
import { useRef, useState, memo } from "react";
import { FiCheck, FiCopy, FiUsers } from "react-icons/fi";

function WaitingScreenComponent({ game, notice }: { game: MemoryMatchView; notice?: React.ReactNode }) {
	const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
	const link = useRef<HTMLElement>(null);

	async function copyLink() {
		// The clipboard API exists only on https and localhost (a phone on the LAN at http://192.168… has none),
		// so fall back to the older copy command on the selected text, and last to copying by hand.
		let done = false;
		try {
			await navigator.clipboard.writeText(window.location.href);
			done = true;
		} catch {
			if (link.current) window.getSelection()?.selectAllChildren(link.current);
			try {
				done = document.execCommand("copy");
			} catch {
				done = false;
			}
		}
		setCopy(done ? "copied" : "manual");
		if (done) setTimeout(() => setCopy("idle"), 2000);
	}

	return (
		<div className='relative min-h-screen py-8 px-4 overflow-hidden'>
			{/* Background */}
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img
				src='/assets/splash/loading-bg-1920x1080.png'
				alt=''
				className='absolute inset-0 h-full w-full object-cover -z-10'
				aria-hidden='true'
			/>

			<div className='max-w-lg mx-auto'>
				{notice}
				<div className='bg-surface backdrop-blur-sm p-8 rounded-2xl border border-surface-border text-center' style={{ boxShadow: 'var(--shadow-xl)' }}>
					{/* Game logo */}
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src='/assets/logos/logo-icon-only-128.png'
						alt='Memory Match'
						className='w-16 h-16 mx-auto mb-4 rounded-xl'
					/>

					<h1 className='text-2xl font-bold text-text-primary mb-2'>Waiting for Player 2</h1>

					{/* Bouncing dots */}
					<div className='flex items-center justify-center gap-1.5 mb-6'>
						<div
							className='h-2 w-2 bg-brand rounded-full animate-bounce'
							style={{ animationDelay: "0ms" }}
						></div>
						<div
							className='h-2 w-2 bg-brand rounded-full animate-bounce'
							style={{ animationDelay: "150ms" }}
						></div>
						<div
							className='h-2 w-2 bg-brand rounded-full animate-bounce'
							style={{ animationDelay: "300ms" }}
						></div>
					</div>

					<p className='text-text-secondary mb-6'>Share the game link with a friend to start playing!</p>

					{/* Link display */}
					<div className='bg-bg-tertiary p-3 rounded-lg mb-4 border border-surface-border'>
						<code
							ref={link}
							className='text-sm text-brand-text break-all'
						>
							{typeof window !== "undefined" ? window.location.href : ""}
						</code>
					</div>

					{/* Copy button */}
					<button
						type='button'
						onClick={copyLink}
						className='inline-flex items-center gap-2 px-6 py-3 bg-brand text-text-inverse rounded-xl font-semibold hover:bg-brand-hover transition-all active:scale-95'
						style={{ boxShadow: 'var(--shadow-brand)' }}
					>
						{copy === "copied" ?
							<>
								<FiCheck className='w-4 h-4' />
								Copied!
							</>
						:	<>
								<FiCopy className='w-4 h-4' />
								Copy Link
							</>
						}
					</button>

					{copy === "manual" && (
						<p
							className='mt-4 text-sm text-text-secondary'
							role='status'
							data-copy-manual
						>
							This browser didn&apos;t allow copying. The link is selected: press Ctrl+C, or long-press it on a phone.
						</p>
					)}

					{/* Players section */}
					<div className='mt-8 pt-6 border-t border-surface-border'>
						<div className='flex items-center justify-center gap-2 mb-4'>
							<FiUsers className='w-4 h-4 text-text-secondary' />
							<h3 className='text-sm font-semibold text-text-secondary uppercase tracking-wider'>Players</h3>
						</div>
						<div className='space-y-2'>
							{game.players.map((player, index) => (
								<div
									key={player.id}
									className='flex items-center gap-3 bg-bg-tertiary p-3 rounded-lg border border-surface-border'
								>
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img 
										src={player.avatar} 
										alt={player.username}
										className='w-10 h-10 rounded-full border-2 border-surface-border'
									/>
									<div className='flex-1'>
										<span className='font-medium text-text-primary block'>
											{player.username} {player.id === game.hostId && "(Host)"}
										</span>
										<span className='text-xs text-text-tertiary'>Player {index + 1}</span>
									</div>
								</div>
							))}
							{/* Empty slot for Player 2 */}
							{game.players.length < 2 && (
								<div className='flex items-center justify-center bg-bg-secondary p-3 rounded-lg border border-dashed border-surface-border'>
									<span className='text-sm text-text-tertiary italic'>Waiting for opponent...</span>
								</div>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

export const WaitingScreen = memo(WaitingScreenComponent);
