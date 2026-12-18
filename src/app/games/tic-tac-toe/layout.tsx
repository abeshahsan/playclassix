import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Tic Tac Toe",
	description: "Play Tic Tac Toe with a friend in real time. Share a link and take turns placing X and O.",
};

export default function TicTacToeLayout({ children }: { children: React.ReactNode }) {
	return children;
}
