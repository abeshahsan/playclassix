import { memo, useState } from "react";
import { cardImage } from "@/features/memory-match/engine/constants";

interface CardProps {
	id: number;
	/** The picture, or null when it isn't known: face down, or just turned over and the reply still on its way. */
	word: string | null;
	open: boolean;
	matched: boolean;
	canPlay: boolean;
	onPlay: (cardId: number) => void;
}

function CardComponent({ id, word, open, matched, canPlay, onPlay }: CardProps) {
	// Keeps the picture on the card while it turns back, then forgets it.
	const [lastWord, setLastWord] = useState(word);
	if (word && word !== lastWord) setLastWord(word);
	const picture = word ?? lastWord;

	const enabled = canPlay && !open;
	const state = matched ? `${word}, matched` : open ? (word ?? "turning over") : "face down";

	return (
		<button
			type='button'
			data-card={id}
			data-open={open || undefined}
			aria-label={`Card ${id + 1}: ${state}`}
			disabled={!enabled}
			onClick={() => onPlay(id)}
			onTransitionEnd={() => !open && setLastWord(null)}
			className={`relative block w-full aspect-square rounded-xl transition-all duration-500 transform-3d ${open ? "rotate-y-180" : ""} ${enabled ? "cursor-pointer hover:scale-105 hover:shadow-lg" : "cursor-default"} focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring`}
		>
			{/* Face down */}
			<span className='absolute inset-0 rounded-xl shadow-md overflow-hidden backface-hidden'>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src='/assets/cards/card-back-200x280.webp'
					alt=''
					className='h-full w-full object-cover rounded-xl'
					draggable={false}
				/>
			</span>

			{/* Face up */}
			<span
				className={`absolute inset-0 rounded-xl shadow-lg overflow-hidden backface-hidden rotate-y-180 bg-white ring-2 ${matched ? "ring-success" : "ring-brand"}`}
			>
				{picture && (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={cardImage(picture)}
						alt=''
						className='h-full w-full object-cover rounded-xl'
						draggable={false}
					/>
				)}
				{matched && (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src='/assets/cards/card-matched-overlay-200x280.png'
						alt=''
						className='absolute inset-0 h-full w-full rounded-xl pointer-events-none'
						draggable={false}
					/>
				)}
			</span>
		</button>
	);
}

export const Card = memo(CardComponent);
