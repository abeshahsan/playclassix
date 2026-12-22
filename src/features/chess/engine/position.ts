import { Chess } from "chess.js";
import { ChessColor, ChessPiece, ChessPieceType, ChessPromotion } from "@/features/chess/types";

// chess.js generates the legal moves and knows check and mate. The draw rules are done here, because
// chess.js 1.4 (a) misses a repetition when a pinned pawn seems able to capture en passant, and
// (b) ends the game at three repetitions or fifty moves, where the rules only let a player claim a draw.

export interface LegalMove {
	from: string;
	to: string;
	promotion?: ChessPromotion;
}

export interface ChessPosition {
	/** 64 squares from a8 to h1, row by row. */
	board: (ChessPiece | null)[];
	turn: ChessColor;
	fen: string;
	/** The side to move is in check. */
	check: boolean;
	checkmate: boolean;
	stalemate: boolean;
	/** Neither side can ever give mate: too few pieces left, or only kings and pawns locked for good. */
	deadPosition: boolean;
	/** How many times this position has been on the board, this time included. */
	repetitions: number;
	/** Moves by either side since the last capture or pawn move. */
	quietPlies: number;
	legalMoves: LegalMove[];
	/** Pieces each side has taken, in the order they were taken. A promoted pawn counts as what it became. */
	captured: Record<ChessColor, ChessPieceType[]>;
	/** The moves in standard notation ("Nf3", "O-O", "exd5"). */
	notation: string[];
}

/** Square name by board index: 0 = a8, 63 = h1. */
export const squareAt = (index: number) => `${"abcdefgh"[index % 8]}${8 - Math.floor(index / 8)}`;

const COLOR: Record<"w" | "b", ChessColor> = { w: "white", b: "black" };

/**
 * What makes two positions "the same": pieces, side to move, castling rights, and an en passant capture
 * that is really possible. Those are the first four FEN fields; chess.js writes the en passant square
 * only when the capture is legal.
 */
const repetitionKey = (fen: string) => fen.split(" ", 4).join(" ");

/**
 * Only kings and pawns are left, no pawn can ever move or capture, and neither king can ever reach a pawn it
 * could take. Then nothing but the kings will ever move, and a king can't give check. Says false when in doubt;
 * locked positions with other pieces on the board are not looked at.
 */
export function isLockedForGood(board: ChessPosition["board"]): boolean {
	const forward = (color: ChessColor) => (color === "white" ? -8 : 8);
	/** Squares a pawn on this square attacks. */
	const attacks = (index: number, color: ChessColor) =>
		[-1, 1].filter((side) => (index % 8) + side >= 0 && (index % 8) + side < 8).map((side) => index + forward(color) + side);

	const guarded = { white: new Set<number>(), black: new Set<number>() };
	for (const [index, piece] of board.entries()) {
		if (!piece || piece.type === "k") continue;
		if (piece.type !== "p") return false;
		// Every pawn has a pawn right in front of it, so none can step forward.
		if (board[index + forward(piece.color)]?.type !== "p") return false;
		for (const target of attacks(index, piece.color)) {
			if (board[target]?.type === "p" && board[target].color !== piece.color) return false;
			guarded[piece.color].add(target);
		}
	}

	// Walk each king everywhere it could ever go, as if the other king were never in the way.
	for (const color of ["white", "black"] as const) {
		const enemyGuards = guarded[color === "white" ? "black" : "white"];
		const seen = new Set([board.findIndex((piece) => piece?.type === "k" && piece.color === color)]);
		for (const at of seen) {
			for (const row of [-1, 0, 1])
				for (const side of [-1, 0, 1]) {
					const file = (at % 8) + side;
					const next = at + row * 8 + side;
					if (file < 0 || file > 7 || next < 0 || next > 63 || enemyGuards.has(next)) continue;
					const pawn = board[next]?.type === "p" ? board[next] : null;
					if (pawn && pawn.color !== color) return false; // it can take this pawn
					if (!pawn) seen.add(next);
				}
		}
	}
	return true;
}

interface Replay {
	moves: string[];
	chess: Chess;
	fen: string;
	seen: Map<string, number>;
	repetitions: number;
	captured: Record<ChessColor, ChessPieceType[]>;
	notation: string[];
	/** Worked out after the last move; null until then. */
	position: ChessPosition | null;
}

function startReplay(): Replay {
	const chess = new Chess();
	const fen = chess.fen();
	return { moves: [], chess, fen, seen: new Map([[repetitionKey(fen), 1]]), repetitions: 1, captured: { white: [], black: [] }, notation: [], position: null };
}

// The last round replayed. The next call is nearly always the same round plus a move, and replaying a long
// game from the start each time takes long enough to notice on a phone.
let latest: Replay | null = null;

/** Replays a round from the start position. Throws if a stored move is not legal, so bad data can't be played on. Don't change the result: it is shared. */
export function positionAfter(moves: readonly string[]): ChessPosition {
	const replay = latest && latest.moves.every((move, i) => move === moves[i]) ? latest : startReplay();
	// Kept again only once every move has gone through.
	latest = null;

	for (const move of moves.slice(replay.moves.length)) {
		const promotion = move.slice(4) || undefined;
		const played = replay.chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion });
		replay.fen = played.after;
		replay.notation.push(played.san);
		if (played.captured) replay.captured[COLOR[played.color]].push(played.captured);
		const key = repetitionKey(replay.fen);
		replay.repetitions = (replay.seen.get(key) ?? 0) + 1;
		replay.seen.set(key, replay.repetitions);
		replay.moves.push(move);
		replay.position = null;
	}
	replay.position ??= describe(replay);
	latest = replay;
	return replay.position;
}

/**
 * Every legal move. The public `chess.moves({ verbose: true })` also writes the notation and two whole
 * positions for each move, which takes about 40 times as long, and this runs after every move. So this reads
 * the private list behind it; that is why package.json pins the chess.js version, and a test compares the two.
 */
const legalMovesIn = (chess: Chess): LegalMove[] =>
	(chess["_moves"]() as { from: number; to: number; promotion?: string }[]).map((move) => ({
		from: squareName(move.from),
		to: squareName(move.to),
		...(move.promotion && { promotion: move.promotion as ChessPromotion }),
	}));

/** chess.js numbers squares in rows of 16: 0 = a8, 7 = h8, 16 = a7. */
const squareName = (square: number) => squareAt((square >> 4) * 8 + (square & 15));

function describe({ chess, fen, repetitions, captured, notation }: Replay): ChessPosition {
	const board = chess
		.board()
		.flat()
		.map((piece) => piece && { type: piece.type, color: COLOR[piece.color] });
	const legalMoves = legalMovesIn(chess);
	const check = chess.isCheck();
	return {
		board,
		turn: COLOR[chess.turn()],
		fen,
		check,
		checkmate: check && legalMoves.length === 0,
		stalemate: !check && legalMoves.length === 0,
		deadPosition: chess.isInsufficientMaterial() || isLockedForGood(board),
		repetitions,
		quietPlies: Number(fen.split(" ")[4]),
		legalMoves,
		captured: { white: [...captured.white], black: [...captured.black] },
		notation: [...notation],
	};
}
