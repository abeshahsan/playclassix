import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Chess",
	description: "Play chess with a friend in real time. Share a link and play by the standard rules.",
};

export default function ChessLayout({ children }: { children: React.ReactNode }) {
	return children;
}
