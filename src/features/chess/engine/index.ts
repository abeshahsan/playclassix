import { GameEngine, MoveError } from "@/shared/types";
import {
	ChessAction,
	ChessActionErrorType,
	ChessColor,
	ChessCreateParams,
	ChessEndReason,
	ChessGameRoom,
	ChessMoveErrorType,
	ChessMoveParams,
} from "@/features/chess/types";
import { CHESS_MAX_PLAYERS } from "./constants";
import { ChessPosition, positionAfter } from "./position";

export { positionAfter, squareAt } from "./position";
export type { ChessPosition, LegalMove } from "./position";

type Result = { success: true; game: ChessGameRoom } | { success: false; error: MoveError };

function fail(type: ChessMoveErrorType | ChessActionErrorType): Result {
	return { success: false, error: { type } };
}

export function colorOf(game: ChessGameRoom, playerId: string): ChessColor | null {
	if (!game.players.some((p) => p.id === playerId)) return null;
	return game.whitePlayerId === playerId ? "white" : "black";
}

function otherPlayerId(game: ChessGameRoom, playerId: string): string {
	return game.players.find((p) => p.id !== playerId)?.id ?? playerId;
}

/** White moves on even plies, black on odd ones. */
export function currentPlayerId(game: ChessGameRoom): string {
	return game.moves.length % 2 === 0 ? game.whitePlayerId : otherPlayerId(game, game.whitePlayerId);
}

/** Moves this side has made this round. */
const movesMadeBy = (game: ChessGameRoom, color: ChessColor) =>
	color === "white" ? Math.ceil(game.moves.length / 2) : Math.floor(game.moves.length / 2);

/** The draw a player may claim in this position, if any. */
export function claimableDraw(position: ChessPosition): "threefold-repetition" | "fifty-moves" | null {
	if (position.repetitions >= 3) return "threefold-repetition";
	if (position.quietPlies >= 100) return "fifty-moves";
	return null;
}

/** How the round ends by itself in this position, if it does. Mate comes first: it beats every draw rule. */
export function automaticEnd(position: ChessPosition): ChessEndReason | null {
	if (position.checkmate) return "checkmate";
	if (position.stalemate) return "stalemate";
	if (position.deadPosition) return "dead-position";
	if (position.repetitions >= 5) return "fivefold-repetition";
	if (position.quietPlies >= 150) return "seventy-five-moves";
	return null;
}

/** Whether this player may offer a draw now: one offer per move made, none while one is open. */
export function canOfferDraw(game: ChessGameRoom, playerId: string): boolean {
	const color = colorOf(game, playerId);
	if (!color || game.status !== "in-progress" || game.drawOffer) return false;
	const last = game.drawOfferedAt[color];
	return last === null || movesMadeBy(game, color) > last;
}

function endRound(game: ChessGameRoom, winnerId: string | null, endReason: ChessEndReason): ChessGameRoom {
	return {
		...game,
		status: "completed",
		winnerId,
		endReason,
		drawOffer: null,
		draws: winnerId ? game.draws : game.draws + 1,
		players: game.players.map((p) => (p.id === winnerId ? { ...p, score: p.score + 1 } : p)),
	};
}

const freshRound = () => ({
	moves: [] as string[],
	winnerId: null,
	endReason: null,
	drawOffer: null,
	drawOfferedAt: { white: null, black: null },
});

function createGame(params: ChessCreateParams): ChessGameRoom {
	return {
		gameId: params.gameId,
		hostId: params.hostId,
		players: [{ id: params.hostId, username: params.hostUsername, avatar: params.hostAvatar, score: 0 }],
		status: "waiting",
		createdAt: Date.now(),
		...freshRound(),
		whitePlayerId: params.hostId,
		draws: 0,
		round: 1,
		version: 1,
	};
}

function canJoinGame(game: ChessGameRoom, playerId: string): boolean {
	return game.players.some((p) => p.id === playerId) || game.players.length < CHESS_MAX_PLAYERS;
}

function addPlayerToGame(game: ChessGameRoom, playerId: string, username: string, avatar: string): ChessGameRoom {
	if (game.players.some((p) => p.id === playerId)) return game;
	if (game.players.length >= CHESS_MAX_PLAYERS) return game;

	const players = [...game.players, { id: playerId, username, avatar, score: 0 }];
	return {
		...game,
		players,
		status: players.length === CHESS_MAX_PLAYERS ? "in-progress" : game.status,
		version: game.version + 1,
	};
}

function processMove(game: ChessGameRoom, move: ChessMoveParams, playerId: string): Result {
	if (game.status !== "in-progress") return fail("game_not_in_progress");
	if (!colorOf(game, playerId)) return fail("not_a_player");
	if (move.round !== game.round || move.ply !== game.moves.length) return fail("stale_move");
	if (currentPlayerId(game) !== playerId) return fail("not_your_turn");

	const candidates = positionAfter(game.moves).legalMoves.filter((m) => m.from === move.from && m.to === move.to);
	if (candidates.length === 0) return fail("illegal_move");
	if (candidates[0].promotion && move.promotion === undefined) return fail("promotion_required");
	const legal = candidates.find((m) => m.promotion === move.promotion);
	if (!legal) return fail("illegal_move");

	const moves = [...game.moves, `${legal.from}${legal.to}${legal.promotion ?? ""}`];
	const next: ChessGameRoom = {
		...game,
		moves,
		// Moving turns down the opponent's offer; the mover's own offer stays open for the opponent.
		drawOffer: game.drawOffer === playerId ? playerId : null,
		version: game.version + 1,
	};
	const end = automaticEnd(positionAfter(moves));
	return { success: true, game: end ? endRound(next, end === "checkmate" ? playerId : null, end) : next };
}

/** Everything a player can do besides moving. `round` is the round they were looking at. */
function processAction(game: ChessGameRoom, action: ChessAction, round: number, playerId: string): Result {
	const color = colorOf(game, playerId);
	if (!color) return fail("not_a_player");
	if (round !== game.round) return fail("stale_round");
	if (game.status !== "in-progress") return fail("game_not_in_progress");

	const changed: ChessGameRoom = { ...game, version: game.version + 1 };
	const theirOffer = game.drawOffer !== null && game.drawOffer !== playerId;

	switch (action) {
		case "resign": {
			const opponentHasMore = positionAfter(game.moves).board.some(
				(piece) => piece && piece.color !== color && piece.type !== "k",
			);
			return {
				success: true,
				game:
					opponentHasMore ?
						endRound(changed, otherPlayerId(game, playerId), "resignation")
					:	endRound(changed, null, "resignation-lone-king"),
			};
		}
		case "offer-draw":
			// Both want a draw.
			if (theirOffer) return { success: true, game: endRound(changed, null, "agreement") };
			if (game.drawOffer) return fail("already_offered");
			if (!canOfferDraw(game, playerId)) return fail("offer_too_soon");
			return {
				success: true,
				game: {
					...changed,
					drawOffer: playerId,
					drawOfferedAt: { ...game.drawOfferedAt, [color]: movesMadeBy(game, color) },
				},
			};
		case "accept-draw":
			if (!theirOffer) return fail("no_draw_offer");
			return { success: true, game: endRound(changed, null, "agreement") };
		case "decline-draw":
			if (!theirOffer) return fail("no_draw_offer");
			return { success: true, game: { ...changed, drawOffer: null } };
		case "claim-draw": {
			// Either player may claim while the position stands. For the one who just moved, this is the
			// rulebook's "claim with the move that brings the position about".
			const reason = claimableDraw(positionAfter(game.moves));
			return reason ? { success: true, game: endRound(changed, null, reason) } : fail("cannot_claim");
		}
	}
}

/**
 * Starts the next round in the same room. Both players keep their colour.
 * `round` is the round the requester saw end; if a rematch already happened, nothing changes.
 */
function startRematch(game: ChessGameRoom, playerId: string, round: number): Result {
	if (!colorOf(game, playerId)) return fail("not_a_player");
	if (round !== game.round) return { success: true, game };
	if (game.status !== "completed") return fail("game_not_in_progress");

	return {
		success: true,
		game: {
			...game,
			...freshRound(),
			status: "in-progress",
			round: game.round + 1,
			version: game.version + 1,
		},
	};
}

function isGameExpired(game: ChessGameRoom, ttlSeconds: number): boolean {
	return Date.now() > game.createdAt + ttlSeconds * 1000;
}

export const chessEngine: GameEngine<ChessGameRoom, ChessCreateParams, ChessMoveParams> & {
	processAction: typeof processAction;
	startRematch: typeof startRematch;
} = {
	createGame,
	canJoinGame,
	addPlayerToGame,
	processMove,
	processAction,
	startRematch,
	isGameExpired,
};
