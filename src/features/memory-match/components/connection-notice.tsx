import { Notice } from "./notice";

/** Shown while live updates are down. Moves still go through; the other player's don't arrive. */
export function ConnectionNotice({ lost, failed }: { lost: boolean; failed: boolean }) {
	if (failed) {
		return (
			<Notice
				tone='warning'
				role='status'
				data-live-failed
			>
				Live updates couldn&apos;t start, so the other player&apos;s moves won&apos;t show.
				<button
					type='button'
					onClick={() => window.location.reload()}
					className='font-semibold text-brand-text underline underline-offset-2'
				>
					Reload the page
				</button>
			</Notice>
		);
	}
	if (!lost) return null;
	return (
		<Notice
			tone='warning'
			role='status'
			data-connection-lost
		>
			<span
				className='h-2 w-2 shrink-0 animate-pulse rounded-full bg-warning'
				aria-hidden
			/>
			Connection lost. Reconnecting…
		</Notice>
	);
}
