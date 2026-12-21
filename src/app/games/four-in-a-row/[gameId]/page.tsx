"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useRef } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { useGamer } from "@/shared/hooks/useGamer";
import { Board, GameFrame, PlayersBar, StatusLine, WaitingScreen } from "@/features/four-in-a-row/components";
import {
	useOpponentOffline,
	useFourInARowGame,
	useFourInARowMove,
	useFourInARowRematch,
} from "@/features/four-in-a-row/hooks";
import { FourInARowApiError } from "@/features/four-in-a-row/api-client";
import { discOf } from "@/features/four-in-a-row/engine";


export default function FourInARowGamePage() {
	const gameId = useParams<{ gameId: string }>().gameId;
	const { data: gamer, isPending: gamerPending } = useGamer();
	const myId = gamer?.id;

	const { query: gameQuery, connectionLost, onlineIds, liveFailed } = useFourInARowGame(gameId, !!myId);
	const move = useFourInARowMove(gameId, myId);
	const rematch = useFourInARowRematch(gameId);
	const game = gameQuery.data;
	const opponentId = game?.players.find((p) => p.id !== myId)?.id;
	const opponentOffline = useOpponentOffline(onlineIds, opponentId, connectionLost);

	const canPlay = !!game && !!myId && game.status === "in-progress" && game.currentTurn === myId && !move.isPending;

	// `move.isPending` only changes on the next render; a fast double click lands before that.
	// The ref blocks a second move at once.
	const moving = useRef(false);
	const { mutate } = move;
	const play = useCallback(
		(column: number) => {
			if (!game || !canPlay || moving.current) return;
			moving.current = true;
			mutate({ column, version: game.version }, { onSettled: () => (moving.current = false) });
		},
		[game, canPlay, mutate],
	);

	// The room is gone from the server (expired after 2 h idle). Any request can be the one that finds out:
	// a move, a rematch, or a background refetch (window focus, reconnect) while the old board is still on screen.
	const gone = [gameQuery.error, move.error, rematch.error].some(
		(error) => error instanceof FourInARowApiError && error.status === 404,
	);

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
				text='This game has expired. Games end after 2 hours without a move.'
				action={{ label: "Start a new game", href: "/games/four-in-a-row/new-game" }}
			/>
		);
	} else if (gameQuery.isError && !game) {
		const error = gameQuery.error;
		const apiError = error instanceof FourInARowApiError ? error : null;
		body = (
			<Problem
				text={apiError?.message ?? "Couldn't load the game. Try again."}
				action={
					// Connection or server trouble may pass; anything else (gone, full) needs a different game.
					!apiError || apiError.retryable ?
						{ label: "Try again", onClick: () => gameQuery.refetch(), busy: gameQuery.isFetching }
					: apiError.status === 401 ?
						{ label: "Reload", onClick: () => window.location.reload() }
					:	{ label: "Start a new game", href: "/games/four-in-a-row/new-game" }
				}
			/>
		);
	} else if (!game || !myId) {
		body = <Message text='Loading game…' />;
	} else if (game.status === "waiting") {
		body = <WaitingScreen game={game} />;
	} else {
		body = (
			<div className='space-y-4'>
				<PlayersBar
					game={game}
					myId={myId}
					opponentOffline={opponentOffline}
				/>
				<Board
					board={game.board}
					winLine={game.winLine}
					round={game.round}
					myDisc={discOf(game, myId)}
					// Point out the opponent's move while it's your turn to answer it.
					lastMove={game.status === "in-progress" && game.currentTurn === myId ? (game.lastMove ?? null) : null}
					canPlay={canPlay}
					onPlay={play}
				/>
				<StatusLine
					game={game}
					myId={myId}
					opponentOffline={opponentOffline}
				/>
				{/* Only while the board is still the one the failed move was made on. */}
				{move.isError && move.variables?.version === game.version && (
					<p
						className='text-center text-sm text-danger'
						role='alert'
					>
						{move.error.message}
					</p>
				)}
				{game.status === "completed" && (
					<div className='flex flex-col gap-2 sm:flex-row'>
						<button
							type='button'
							onClick={() => rematch.mutate(game.round)}
							disabled={rematch.isPending}
							className='flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-brand py-3 px-6 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60'
							style={{ boxShadow: "var(--shadow-brand)" }}
						>
							<FiRefreshCw className='h-4 w-4' />
							Rematch
						</button>
						<Link
							href='/games'
							className='flex-1 inline-flex items-center justify-center rounded-xl border border-surface-border py-3 px-6 text-sm font-semibold text-text-primary hover:bg-surface-hover transition-colors'
						>
							Back to games
						</Link>
					</div>
				)}
				{rematch.isError && game.status === "completed" && (
					<p
						className='text-center text-sm text-danger'
						role='alert'
					>
						{rematch.error.message}
					</p>
				)}
			</div>
		);
	}

	return (
		<GameFrame>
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
