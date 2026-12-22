import Link from "next/link";
import { FiAlertCircle } from "react-icons/fi";

export type ProblemAction = { label: string; busy?: boolean } & ({ onClick: () => void } | { href: string });

/** What went wrong, and the one thing to do next. */
export function Problem({ text, action }: { text: string; action: ProblemAction }) {
	const className =
		"inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60";
	return (
		<div className='flex flex-col items-center gap-5'>
			<div className='h-12 w-12 flex items-center justify-center rounded-full bg-danger-muted'>
				<FiAlertCircle className='w-6 h-6 text-danger' />
			</div>
			<p
				className='text-text-secondary'
				role='alert'
				data-problem
			>
				{text}
			</p>
			{"href" in action ?
				<Link
					href={action.href}
					className={className}
				>
					{action.label}
				</Link>
			:	<button
					type='button'
					onClick={action.onClick}
					disabled={action.busy}
					className={className}
				>
					{action.busy ? "Trying…" : action.label}
				</button>
			}
		</div>
	);
}
