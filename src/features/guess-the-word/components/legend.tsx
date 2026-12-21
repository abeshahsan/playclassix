import { LetterMark } from "@/features/guess-the-word/types";
import { MARK_LABEL, MarkSign, markClass } from "./tile";

const MARKS: LetterMark[] = ["correct", "present", "absent"];

/** What the three tile looks mean, in one line. */
export function Legend({ className = "" }: { className?: string }) {
	return (
		<ul
			className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-text-secondary ${className}`}
			aria-label='What the colours mean'
			data-legend
		>
			{MARKS.map((mark) => (
				<li
					key={mark}
					className='flex items-center gap-1.5'
				>
					<span
						className={`relative inline-block h-4 w-4 rounded ${markClass(mark)}`}
						aria-hidden='true'
					>
						<MarkSign
							mark={mark}
							className='absolute right-0.5 top-0.5 h-1.5 w-1.5'
						/>
					</span>
					{MARK_LABEL[mark][0].toUpperCase() + MARK_LABEL[mark].slice(1)}
				</li>
			))}
		</ul>
	);
}
