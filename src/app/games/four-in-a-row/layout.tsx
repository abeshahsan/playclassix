import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Four in a Row",
	description: "Play Four in a Row with a friend in real time. Share a link and take turns dropping discs; four in a row wins.",
};

export default function FourInARowLayout({ children }: { children: React.ReactNode }) {
	return children;
}
