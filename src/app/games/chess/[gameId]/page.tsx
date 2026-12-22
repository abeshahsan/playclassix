"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, useRef } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { useGamer } from "@/shared/hooks/useGamer";
import { ApiError } from "@/shared/utils/api-request";
import { Board, GameActions, GameFrame, MoveList, PlayersBar, StatusLine, WaitingScreen } from "@/features/chess/components";
import {
	useChessAction,
	useOpponentOffline,
	useChessGame,
	useChessMove,
	useChessRematch,
} from "@/features/chess/hooks";
import { colorOf, currentPlayerId, positionAfter } from "@/features/chess/engine";
import styles from "@/features/chess/components/chess.module.css";
import { ChessMoveParams } from "@/features/chess/types";


export default function ChessGamePage() {
	const gameId = useParams<{ gameId: string }>().gameId;
	const { data: gamer, isPending: gamerPending } = useGamer();
	const myId = gamer?.id;

	const { query: gameQuery, connectionLost, onlineIds, liveFailed } = useChessGame(gameId, !!myId);
	const move = useChessMove(gameId, myId);
	const action = useChessAction(gameId);
	const rematch = useChessRematch(gameId);
	const game = gameQuery.data;
	const position = useMemo(() => game && positionAfter(game.moves), [game]);
	const opponentId = game?.players.find((p) => p.id !== myId)?.id;
	const opponentOffline = useOpponentOffline(onlineIds, opponentId, connectionLost);

	const canPlay = !!game && !!myId && game.status === "in-progress" && currentPlayerId(game) === myId && !move.isPending;

	// `move.isPending` only changes on the next render; a fast double click lands before that.
	// The ref blocks a second move at once.
	const moving = useRef(false);
	const { mutate } = move;
	const play = useCallback(
		(next: ChessMoveParams) => {
			if (!canPlay || moving.current) return;
			moving.current = true;
			mutate(next, { onSettled: () => (moving.current = false) });
		},
		[canPlay, mutate],
	);

	// The room is gone from the server (expired after a day idle). Any request can be the one that finds out:
	// a move, a draw offer, a rematch, or a background refetch (window focus, reconnect) while the old board is still on screen.
	const gone = [gameQuery.error, move.error, action.error, rematch.error].some(
		(error) => error instanceof ApiError && error.status === 404,
	);

	let playing = false;
	let body: React.ReactNode;

	if (!gamerPending && !myId) {
		body = (
			<Problem
				text="Couldn't load your player. Check your connection and reload the page."
				action={{ label: "Reload", onClick: () => window.location.reload() }}
			/>
		);
	} else if (gone && game) {
		// Seen before, so it expired. (A link that never worked falls to the load error below.)
		body = (
			<Problem
				text='This game has expired. Games end after a day without a move.'
				action={{ label: "Start a new game", href: "/games/chess/new-game" }}
			/>
		);
	} else if (gameQuery.isError && !game) {
		const error = gameQuery.error;
		const apiError = error instanceof ApiError ? error : null;
		body = (
			<Problem
				text={apiError?.message ?? "Couldn't load the game. Try again."}
				action={
					// Connection or server trouble may pass; anything else (gone, full) needs a different game.
					!apiError || apiError.retryable ?
						{ label: "Try again", onClick: () => gameQuery.refetch(), busy: gameQuery.isFetching }
					: apiError.status === 401 ?
						{ label: "Reload", onClick: () => window.location.reload() }
					:	{ label: "Start a new game", href: "/games/chess/new-game" }
				}
			/>
		);
	} else if (!game || !position || !myId) {
		body = <Message text='Loading game…' />;
	} else if (game.status === "waiting") {
		body = <WaitingScreen game={game} />;
	} else {
		playing = true;
		body = (
			<div className={styles.layout}>
				<div className={styles.players}>
					<PlayersBar
						game={game}
						captured={position.captured}
						myId={myId}
						opponentOffline={opponentOffline}
					/>
				</div>
				<div className={styles.board}>
					<Board
						position={position}
						view={colorOf(game, myId) ?? "white"}
						round={game.round}
						ply={game.moves.length}
						lastMove={game.moves.at(-1) ?? null}
						canPlay={canPlay}
						onPlay={play}
					/>
				</div>
				<div className={`${styles.panel} flex flex-col gap-4`}>
					<StatusLine
						game={game}
						myId={myId}
						check={position.check}
						opponentOffline={opponentOffline}
					/>
					{/* Only while the board is still the one the failed move was made on. */}
					{move.isError && move.variables?.round === game.round && move.variables.ply === game.moves.length && (
						<p
							className='text-center text-sm text-danger'
							role='alert'
						>
							{move.error.message}
						</p>
					)}
					{game.status === "in-progress" && (
						<GameActions
							game={game}
							position={position}
							myId={myId}
							busy={action.isPending}
							onAction={(next) => action.mutate({ action: next, round: game.round, version: game.version })}
						/>
					)}
					{action.isError && game.status === "in-progress" && action.variables?.version === game.version && (
						<p
							className='text-center text-sm text-danger'
							role='alert'
						>
							{action.error.message}
						</p>
					)}
					{game.status === "completed" && (
						<div className='flex flex-col gap-2 sm:flex-row'>
							<button
								type='button'
								onClick={() => rematch.mutate(game.round)}
								disabled={rematch.isPending}
								className='flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-brand py-3 px-3 whitespace-nowrap text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60'
								style={{ boxShadow: "var(--shadow-brand)" }}
							>
								<FiRefreshCw className='h-4 w-4' />
								Rematch
							</button>
							<Link
								href='/games'
								className='flex-1 inline-flex items-center justify-center rounded-xl border border-surface-border py-3 px-3 whitespace-nowrap text-sm font-semibold text-text-primary hover:bg-surface-hover transition-colors'
							>
								Back to games
							</Link>
						</div>
					)}
					{rematch.isError && rematch.variables === game.round && game.status === "completed" && (
						<p
							className='text-center text-sm text-danger'
							role='alert'
						>
							{rematch.error.message}
						</p>
					)}
					<MoveList notation={position.notation} />
				</div>
			</div>
		);
	}

	return (
		<GameFrame wide={playing}>
			{liveFailed && game && !gone ?
				<p
					className='mb-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-xl bg-warning-muted px-3 py-2 text-center text-sm text-text-primary'
					role='status'
					data-live-failed
				>
					Live updates couldn&apos;t start, so the other player&apos;s moves won&apos;t show.
					<button
						type='button'
						onClick={() => window.location.reload()}
						className='font-semibold text-brand-text underline underline-offset-2'
					>
						Reload the page
					</button>
				</p>
			: connectionLost && game && !gone && (
				<p
					className='mb-4 flex items-center justify-center gap-2 rounded-xl bg-warning-muted px-3 py-2 text-sm text-text-primary'
					role='status'
					data-connection-lost
				>
					<span
						className='h-2 w-2 shrink-0 animate-pulse rounded-full bg-warning'
						aria-hidden
					/>
					Connection lost. Reconnecting…
				</p>
			)}
			{body}
		</GameFrame>
	);
}

function Message({ text }: { text: string }) {
	return <p className='py-10 text-center text-text-secondary'>{text}</p>;
}

type ProblemAction = { label: string; busy?: boolean } & ({ onClick: () => void } | { href: string });

/** A load problem: what happened, and the one thing to do next. */
function Problem({ text, action }: { text: string; action: ProblemAction }) {
	const className =
		"inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60";
	return (
		<div className='flex flex-col items-center gap-5 py-8 text-center'>
			<p
				className='text-text-secondary'
				data-problem
			>
				{text}
			</p>
			{"href" in action ?
				<Link
					href={action.href}
					className={className}
				>
					{action.label}
				</Link>
			:	<button
					type='button'
					onClick={action.onClick}
					disabled={action.busy}
					className={className}
				>
					{action.busy ? "Trying…" : action.label}
				</button>
			}
		</div>
	);
}
