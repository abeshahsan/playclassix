export interface GameRegistryEntry {
	id: string;
	name: string;
	description: string;
	slug: string;
	icon: string; // URL or path to the icon image
	ogImage?: string; // social preview image
	iscomPleted?: boolean; // for devs purposes
}

export const GameRegistry: Record<string, GameRegistryEntry> = {
	ticTacToe: {
		id: "ticTacToe",
		name: "Tic Tac Toe",
		description: "A classic two-player game where players take turns marking Xs and Os on a 3x3 grid.",
		slug: "tic-tac-toe",
		icon: "/assets/games/tic-tac-toe.svg",
		iscomPleted: true,
	},
	fourInARow: {
		id: "fourInARow",
		name: "Four in a Row",
		description: "Two players drop discs into a seven-column grid. Line up four across, down or diagonally to win.",
		slug: "four-in-a-row",
		icon: "/assets/games/four-in-a-row.svg",
		iscomPleted: true,
	},
	chess: {
		id: "chess",
		name: "Chess",
		description: "The two-player classic with the full standard rules. Checkmate the king to win.",
		slug: "chess",
		icon: "/assets/games/chess.svg",
		iscomPleted: true,
	},
	guessTheWord: {
		id: "guessTheWord",
		name: "Guess the Word",
		description: "Find the hidden five-letter word in six guesses. Each letter shows whether it is in the right spot, elsewhere in the word, or not in it.",
		slug: "guess-the-word",
		icon: "/assets/games/guess-the-word.svg",
		iscomPleted: true,
	},
	guessTheDrawing: {
		id: "guessTheDrawing",
		name: "Guess the Drawing",
		description: "Watch a sketch being drawn line by line and name it before the time runs out. The sooner you get it, the more points.",
		slug: "guess-the-drawing",
		icon: "/assets/games/guess-the-drawing.svg",
		iscomPleted: true,
	},
	snake: {
		id: "snake",
		name: "Snake",
		description: "Control a growing snake to eat food while avoiding collisions with walls and itself.",
		slug: "snake",
		icon: "/assets/ui/game-icon-96.png",
	},
	memoryMatch: {
		id: "memoryMatch",
		name: "Memory Match",
		description: "Flip cards to find matching pairs in this memory challenge game.",
		slug: "memory-match",
		icon: "/assets/logos/logo-icon-only-128.png",
		ogImage: "/assets/social/og-image-1200x630.png",
		iscomPleted: true,
	},
};

export const getAllGames = (): GameRegistryEntry[] => {
	return Object.values(GameRegistry);
};
