import { memo } from "react";
import { FiDelete } from "react-icons/fi";
import { LetterMark } from "@/features/guess-the-word/types";
import { MARK_LABEL, MarkSign, markClass } from "./tile";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

// A click must not move focus onto the key: a later Enter on the physical keyboard would press that key
// again instead of sending the guess. Tab still reaches the keys for keyboard-only players.
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

export type KeyboardKey = string | "enter" | "backspace";

/** On-screen keys, coloured with the best mark each letter has had so far. */
function KeyboardComponent({
	marks,
	disabled,
	onKey,
}: {
	marks: Map<string, LetterMark>;
	disabled: boolean;
	onKey: (key: KeyboardKey) => void;
}) {
	const base =
		"relative flex h-12 min-w-0 items-center justify-center rounded-md text-sm font-semibold uppercase select-none transition-colors disabled:cursor-not-allowed sm:h-14 sm:text-base";
	// surface-active stands out from the panel in both themes (bg-tertiary is the panel colour in dark).
	const plain = "bg-surface-active text-text-primary hover:brightness-95";

	const letterKey = (letter: string) => {
		const mark = marks.get(letter);
		return (
			<button
				key={letter}
				type='button'
				onMouseDown={keepFocus}
				onClick={() => onKey(letter)}
				disabled={disabled}
				// A letter known not to be in the word loses its fill and fades, but stays pressable.
				className={`${base} flex-1 ${
					mark === "absent" ? "text-text-tertiary"
					: mark ? markClass(mark)
					: plain
				}`}
				aria-label={mark ? `${letter.toUpperCase()}, ${MARK_LABEL[mark]}` : letter.toUpperCase()}
				data-key={letter}
				data-mark={mark ?? "unused"}
			>
				{letter}
				{mark && (
					<MarkSign
						mark={mark}
						className='absolute right-1 top-1 h-1.5 w-1.5'
					/>
				)}
			</button>
		);
	};

	return (
		<div
			className='flex flex-col gap-1.5'
			data-keyboard
		>
			<div className='flex gap-1'>{[...ROWS[0]].map(letterKey)}</div>
			<div className='flex gap-1 px-[5%]'>{[...ROWS[1]].map(letterKey)}</div>
			<div className='flex gap-1'>
				<button
					type='button'
					onMouseDown={keepFocus}
					onClick={() => onKey("enter")}
					disabled={disabled}
					className={`${base} ${plain} flex-[1.6] px-1 text-xs sm:text-sm`}
					data-key='enter'
				>
					Enter
				</button>
				{[...ROWS[2]].map(letterKey)}
				<button
					type='button'
					onMouseDown={keepFocus}
					onClick={() => onKey("backspace")}
					disabled={disabled}
					className={`${base} ${plain} flex-[1.6]`}
					aria-label='Delete letter'
					data-key='backspace'
				>
					<FiDelete className='h-5 w-5' />
				</button>
			</div>
		</div>
	);
}

export const Keyboard = memo(KeyboardComponent);
