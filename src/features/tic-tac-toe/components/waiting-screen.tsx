"use client";

import { memo, useRef, useState } from "react";
import { FiCheck, FiCopy } from "react-icons/fi";
import { TicTacToeGameRoom } from "@/features/tic-tac-toe/types";

function WaitingScreenComponent({ game }: { game: TicTacToeGameRoom }) {
	const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
	const input = useRef<HTMLInputElement>(null);
	const host = game.players[0];
	// Only rendered after the game loads in the browser, so `window` is there.
	const url = typeof window === "undefined" ? "" : `${window.location.origin}/games/tic-tac-toe/${game.gameId}`;

	async function copyLink() {
		// The clipboard API exists only on https and localhost (a phone on the LAN at http://192.168… has none),
		// so fall back to the older copy command on the selected text, and last to copying by hand.
		let done = false;
		try {
			await navigator.clipboard.writeText(url);
			done = true;
		} catch {
			input.current?.select();
			try {
				done = document.execCommand("copy");
			} catch {
				done = false;
			}
		}
		if (done) {
			setCopy("copied");
			setTimeout(() => setCopy("idle"), 2000);
		} else {
			input.current?.focus();
			input.current?.select();
			setCopy("manual");
		}
	}

	return (
		<div className='text-center space-y-6'>
			<div className='space-y-2'>
				<h2 className='text-2xl font-bold text-text-primary'>Waiting for a second player</h2>
				<p className='text-text-secondary'>Send this link to a friend. The game starts when they open it.</p>
			</div>

			<div className='flex items-stretch gap-2'>
				<input
					ref={input}
					readOnly
					value={url}
					aria-label='Game link'
					onFocus={(e) => e.currentTarget.select()}
					className='flex-1 min-w-0 rounded-xl border border-surface-border bg-bg-secondary px-3 py-2.5 text-sm font-mono text-text-secondary'
				/>
				<button
					type='button'
					onClick={copyLink}
					className='inline-flex items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors'
				>
					{copy === "copied" ?
						<FiCheck className='w-4 h-4' />
					:	<FiCopy className='w-4 h-4' />}
					{copy === "copied" ? "Copied" : "Copy"}
				</button>
			</div>
			{copy === "manual" && (
				<p
					className='-mt-3 text-sm text-text-secondary'
					role='status'
					data-copy-manual
				>
					This browser didn&apos;t allow copying. The link is selected: press Ctrl+C, or long-press it on a phone.
				</p>
			)}

			<div className='space-y-1 text-sm text-text-tertiary'>
				{host && <p>{host.username} plays X and moves first.</p>}
				{/* Same browser = same player cookie, so the link would just bring you back here. */}
				<p>Playing on one computer? Open the link in another browser or a private window.</p>
			</div>
		</div>
	);
}

export const WaitingScreen = memo(WaitingScreenComponent);
