import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Guess the Word",
	description: "Find the hidden five-letter word in six guesses. After each guess, every letter shows whether it is in the right spot, in the word elsewhere, or not in the word.",
};

export default function GuessTheWordLayout({ children }: { children: React.ReactNode }) {
	return children;
}
