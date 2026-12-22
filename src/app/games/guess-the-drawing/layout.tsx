import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Guess the Drawing",
	description: "Watch a sketch being drawn, line by line, and name it before the time runs out.",
};

export default function GuessTheDrawingLayout({ children }: { children: React.ReactNode }) {
	return children;
}
