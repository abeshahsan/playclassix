/** A message in a tinted box. The tints are see-through, so they lie on the surface colour to stay readable on the dark board. */
export function Notice({ tone, role, children, ...data }: NoticeProps) {
	return (
		<div
			className='mb-4 overflow-hidden rounded-xl bg-surface'
			role={role}
			{...data}
		>
			<p
				className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-3 py-2 text-center text-sm ${
					tone === "danger" ? "bg-danger-muted font-semibold text-danger" : "bg-warning-muted text-text-primary"
				}`}
			>
				{children}
			</p>
		</div>
	);
}

interface NoticeProps {
	tone: "warning" | "danger";
	role: "status" | "alert";
	children: React.ReactNode;
	"data-connection-lost"?: boolean;
	"data-live-failed"?: boolean;
}
