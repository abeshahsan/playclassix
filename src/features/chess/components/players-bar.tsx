import { memo } from "react";
import { ChessGameRoom, ChessPieceType } from "@/features/chess/types";
import { colorOf, currentPlayerId } from "@/features/chess/engine";
import { Piece, PIECE_NAME } from "./piece";
import styles from "./chess.module.css";

/** Both players with their colour rounds won in this room and the pieces they have taken; draws in the middle. */
function PlayersBarComponent({
	game,
	myId,
	captured,
	opponentOffline = false,
}: {
	game: ChessGameRoom;
	captured: Record<"white" | "black", ChessPieceType[]>;
	myId: string;
	opponentOffline?: boolean;
}) {
	// White on the left: the order matches who moves first.
	const players = [
		game.players.find((p) => p.id === game.whitePlayerId),
		game.players.find((p) => p.id !== game.whitePlayerId),
	];
	const playing = game.status === "in-progress";

	const side = (index: number) => {
		const player = players[index];
		if (!player) return <div />;
		const color = colorOf(game, player.id)!;
		const isTurn = playing && currentPlayerId(game) === player.id;
		const offline = opponentOffline && player.id !== myId;
		return (
			<div
				data-player={color}
				data-offline={offline || undefined}
				className={`flex items-center gap-2 min-w-0 rounded-xl p-2 border-2 transition-colors ${
					isTurn ? "border-(--brand)/50 bg-brand-muted" : "border-transparent"
				} ${index === 1 ? styles.second : ""}`}
			>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={player.avatar}
					alt=''
					className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full shrink-0 transition-opacity ${offline ? "opacity-40 grayscale" : ""}`}
				/>
				<div className='min-w-0'>
					<p
						className={`flex items-center gap-1 text-sm font-semibold text-text-primary ${styles.line}`}
					>
						<span className='truncate'>{player.username}</span>
						{player.id === myId && <span className='shrink-0 text-text-tertiary font-normal'>(You)</span>}
					</p>
					{/* Wraps on narrow phones, so "offline" drops below instead of running into the draws. */}
					<div className={`flex flex-wrap items-center gap-x-1.5 ${styles.line}`}>
						<Piece
							piece={{ type: "k", color }}
							onPage
							className='w-4 h-4 shrink-0'
						/>
						<span
							className='text-xs text-text-secondary whitespace-nowrap'
							data-wins
						>
							{player.score} {player.score === 1 ? "win" : "wins"}
						</span>
						{/* On this line, not beside the name: there it would squeeze the name to "A…". */}
						{offline && (
							<span
								className='text-xs text-text-tertiary whitespace-nowrap'
								data-offline-label
							>
								· offline
							</span>
						)}
					</div>
				</div>
			</div>
		);
	};

	return (
		<div className={styles.sides}>
			{side(0)}
			<div className={styles.draws}>
				<p className='text-xs text-text-tertiary'>Draws</p>
				<p
					className='text-sm font-semibold text-text-secondary'
					data-draws
				>
					{game.draws}
				</p>
			</div>
			{side(1)}
			<Captured
				by='white'
				types={captured.white}
			/>
			<Captured
				by='black'
				types={captured.black}
			/>
		</div>
	);
}

const VALUE_ORDER: ChessPieceType[] = ["q", "r", "b", "n", "p"];

/** The pieces one side has taken, strongest first. The row keeps its height while empty, so the board never jumps. */
function Captured({ by, types }: { by: "white" | "black"; types: ChessPieceType[] }) {
	const sorted = [...types].sort((a, b) => VALUE_ORDER.indexOf(a) - VALUE_ORDER.indexOf(b));
	return (
		<div
			className={`flex h-5 min-w-0 px-2 ${by === "black" ? styles.takenByBlack : styles.takenByWhite}`}
			role='img'
			aria-label={`Taken by ${by}: ${sorted.map((type) => PIECE_NAME[type]).join(", ") || "nothing"}`}
			data-captured={by}
		>
			{sorted.map((type, i) => (
				// Each takes at most 12 px and shrinks when there are many; the drawing overlaps its neighbour.
				<span
					key={i}
					className='min-w-0 shrink basis-3 last:min-w-5'
				>
					<Piece
						piece={{ type, color: by === "white" ? "black" : "white" }}
						onPage
						className='h-5 w-5 max-w-none'
					/>
				</span>
			))}
		</div>
	);
}

export const PlayersBar = memo(PlayersBarComponent);
