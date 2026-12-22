import { ChessPiece, ChessPieceType } from "@/features/chess/types";

export const PIECE_NAME: Record<ChessPieceType, string> = {
	k: "king",
	q: "queen",
	r: "rook",
	b: "bishop",
	n: "knight",
	p: "pawn",
};

// Our own drawings, on a 100 × 100 square. `shape` is filled and outlined, `detail` is only lines.
const FOOT = "M29 77H71C76 77 79 80 79 84V90H21V84C21 80 24 77 29 77Z";
const CROWN_BODY = "M31 63H69C66 68 67 73 71 77H29C33 73 34 68 31 63Z";

const DRAWING: Record<ChessPieceType, { shape: string; detail: string }> = {
	p: {
		shape: `M50 18A14 14 0 0 1 59 43H63A3.5 3.5 0 0 1 63 50H58C59 61 63 70 69 77H31C37 70 41 61 42 50H37A3.5 3.5 0 0 1 37 43H41A14 14 0 0 1 50 18Z ${FOOT}`,
		detail: "M41 43H59M42 50H58",
	},
	r: {
		shape: `M27 16H38V24H45V16H55V24H62V16H73V33L65 41L68 70L71 77H29L32 70L35 41L27 33Z ${FOOT}`,
		detail: "M27 33H73M35 41H65M32 70H68",
	},
	b: {
		shape: `M50 8A5.5 5.5 0 0 1 54 17.500C64 25 69 35 69 44C69 51 65 56 60 59H63A3.500 3.500 0 0 1 63 66H59C60 71 64 74 69 77H31C36 74 40 71 41 66H37A3.500 3.500 0 0 1 37 59H40C35 56 31 51 31 44C31 35 36 25 46 17.500A5.500 5.500 0 0 1 50 8Z ${FOOT}`,
		detail: "M40 59H60M41 66H59M58 27L48 42",
	},
	n: {
		shape: `M36 10L46 18C66 20 77 38 73 77H32C31 63 47 58 50 45C44 50 39 49 35 53C31 58 25 59 21 55C17 51 18 46 21 42C26 35 27 28 34 22Z ${FOOT}`,
		detail: "M55 28C64 36 67 50 65 68M24 50L26.500 48M37 32L39 31",
	},
	q: {
		shape: `M15 28A5 5 0 1 1 22 31L33 47L32 25A5 5 0 1 1 38 24L45 44L48 20A5 5 0 1 1 52 20L55 44L62 24A5 5 0 1 1 68 25L67 47L78 31A5 5 0 1 1 85 28L70 63H30Z ${CROWN_BODY} ${FOOT}`,
		detail: "M31 63H69M36 55Q50 51 64 55",
	},
	k: {
		shape: `M46.500 7H53.500V13H60V20H53.500V29C64 22 82 28 82 42C82 51 74 56 70 63H30C26 56 18 51 18 42C18 28 36 22 46.500 29V20H40V13H46.500Z ${CROWN_BODY} ${FOOT}`,
		detail: "M31 63H69M50 32V56M36 55C28 50 26 45 27 41C28 36 36 34 43 38M64 55C72 50 74 45 73 41C72 36 64 34 57 38",
	},
};

const INK = "#2a2440";

/**
 * A chess piece. Black pieces carry a thin light edge. Off the board, small and maybe on a dark page,
 * they need a wider one: `onPage`.
 */
export function Piece({ piece, className = "", onPage = false }: { piece: ChessPiece; className?: string; onPage?: boolean }) {
	const { shape, detail } = DRAWING[piece.type];
	const white = piece.color === "white";
	return (
		<svg
			viewBox='0 0 100 100'
			className={`overflow-visible ${className}`}
			strokeLinejoin='round'
			strokeLinecap='round'
			aria-hidden='true'
		>
			{!white && (
				<path
					d={shape}
					fill='none'
					stroke='#ffffff'
					strokeOpacity={0.9}
					strokeWidth={onPage ? 16 : 8}
				/>
			)}
			<path
				d={shape}
				fill={white ? "#ffffff" : INK}
				stroke={INK}
				strokeWidth={4}
			/>
			<path
				d={detail}
				fill='none'
				stroke={white ? INK : "#d9d3f3"}
				strokeWidth={3}
			/>
		</svg>
	);
}
