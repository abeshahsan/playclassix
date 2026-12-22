"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { useGamer } from "@/shared/hooks/useGamer";
import { Board, GameFrame, Keyboard, KeyboardKey, Legend, Stats } from "@/features/guess-the-word/components";
import { useGuessTheWordGame, useGuessTheWordGuess, useStartGuessTheWord } from "@/features/guess-the-word/hooks";
import { replyFromError } from "@/features/guess-the-word/api-client";
import { ApiError } from "@/shared/utils/api-request";
import { letterMarks } from "@/features/guess-the-word/engine";
import { WORD_LENGTH } from "@/features/guess-the-word/engine/constants";

export default function GuessTheWordGamePage() {
	const gameId = useParams<{ gameId: string }>().gameId;
	const router = useRouter();
	const { data: gamer, isPending: gamerPending } = useGamer();
	const myId = gamer?.id;

	const gameQuery = useGuessTheWordGame(gameId, !!myId);
	const guess = useGuessTheWordGuess(gameId);
	const start = useStartGuessTheWord();
	const game = gameQuery.data?.game;
	const stats = gameQuery.data?.stats ?? null;

	// The letters typed for the next guess, tied to the game version they were typed on: once a guess
	// goes through (or another tab plays on), the version moves and the row starts empty again.
	const [draft, setDraft] = useState({ version: 0, text: "" });
	const typed = game && draft.version === game.version ? draft.text : "";
	// A note about the typed word that never went to the server ("Not enough letters").
	const [notice, setNotice] = useState<string | null>(null);

	const playing = !!game && game.status === "in-progress";
	const canType = playing && !guess.isPending;
	const keyMarks = useMemo(() => letterMarks(game?.guesses ?? []), [game?.guesses]);

	// `guess.isPending` only changes on the next render; Enter pressed twice fast lands before that.
	const sending = useRef(false);
	const { mutate: sendGuess, reset: clearGuessError } = guess;

	const onKey = useCallback(
		(key: KeyboardKey) => {
			if (!game || !canType || sending.current) return;
			if (key === "enter") {
				if (typed.length < WORD_LENGTH) {
					setNotice("Not enough letters");
					return;
				}
				sending.current = true;
				sendGuess(
					{ guess: typed, version: game.version },
					{
						onSettled: () => (sending.current = false),
						// Another tab played on: the board has caught up (new version). Carry the typed word over
						// to it, so Enter sends it again.
						onError: (error) => {
							const caughtUp = replyFromError(error)?.game;
							if (caughtUp && caughtUp.version !== game.version) setDraft({ version: caughtUp.version, text: typed });
						},
					},
				);
				return;
			}
			setNotice(null);
			clearGuessError();
			const text =
				key === "backspace" ? typed.slice(0, -1)
				: typed.length < WORD_LENGTH ? typed + key
				: typed;
			setDraft({ version: game.version, text });
		},
		[game, canType, typed, sendGuess, clearGuessError],
	);

	// The physical keyboard types too. Shortcuts (Ctrl, Cmd, Alt) are left alone, and Enter on a focused
	// button or link does that button's job instead of sending the guess.
	const onKeyRef = useRef(onKey);
	useEffect(() => {
		onKeyRef.current = onKey;
	}, [onKey]);
	useEffect(() => {
		function handle(event: KeyboardEvent) {
			if (event.ctrlKey || event.metaKey || event.altKey || (event.repeat && event.key === "Enter")) return;
			const target = event.target as HTMLElement | null;
			if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
			if (event.key === "Enter") {
				if (target?.closest("button, a")) return;
				event.preventDefault();
				onKeyRef.current("enter");
			} else if (event.key === "Backspace") {
				event.preventDefault();
				onKeyRef.current("backspace");
			} else if (/^[a-zA-Z]$/.test(event.key)) {
				onKeyRef.current(event.key.toLowerCase());
			}
		}
		window.addEventListener("keydown", handle);
		return () => window.removeEventListener("keydown", handle);
	}, []);

	function playAgain() {
		start.mutate(undefined, { onSuccess: ({ game: next }) => router.push(`/games/guess-the-word/${next.gameId}`) });
	}

	// The game is gone from the server (expired after a day without a guess). A guess or a background
	// refetch can be the one that finds out while the old board is still on screen.
	const gone = [gameQuery.error, guess.error].some((error) => error instanceof ApiError && error.status === 404);

	let body: React.ReactNode;

	if (!gamerPending && !myId) {
		body = (
			<Problem
				text="Couldn't load your player. Check your connection and reload the page."
				action={{ label: "Reload", onClick: () => window.location.reload() }}
			/>
		);
	} else if (gone && game) {
		body = (
			<Problem
				text='This game has expired. Games end a day after the last guess.'
				action={{ label: "Start a new game", href: "/games/guess-the-word/new-game" }}
			/>
		);
	} else if (gameQuery.isError && !game) {
		const error = gameQuery.error;
		const apiError = error instanceof ApiError ? error : null;
		body = (
			<Problem
				text={apiError?.message ?? "Couldn't load the game. Try again."}
				action={
					// Connection or server trouble may pass; anything else (gone, someone else's) needs a different game.
					!apiError || apiError.retryable ?
						{ label: "Try again", onClick: () => gameQuery.refetch(), busy: gameQuery.isFetching }
					: apiError.status === 401 ?
						{ label: "Reload", onClick: () => window.location.reload() }
					:	{ label: "Start a new game", href: "/games/guess-the-word/new-game" }
				}
			/>
		);
	} else if (!game || !myId) {
		body = <p className='py-10 text-center text-text-secondary'>Loading game…</p>;
	} else {
		// Stays until the next key press (which clears it), also when the board has caught up with another tab.
		// Not when the guess turned out to have counted: the reply got lost, and the board has moved on since.
		const counted = guess.error instanceof ApiError && guess.error.retryable && guess.variables?.version !== game.version;
		const guessError = guess.isError && !counted ? guess.error.message : null;
		const message = notice ?? guessError;
		const guessCount = game.guesses.length;

		body = (
			<div className='space-y-4'>
				<Board
					guesses={game.guesses}
					typing={playing ? typed : null}
				/>

				{playing ?
					<>
						{/* Always there, so a message appearing doesn't push the keyboard down. */}
						<p
							className={`min-h-5 text-center text-sm font-medium ${guessError && !notice ? "text-danger" : "text-text-primary"}`}
							role='status'
							aria-live='polite'
							data-message
						>
							{guess.isPending ? "Checking…" : message}
						</p>
						<Keyboard
							marks={keyMarks}
							disabled={!canType}
							onKey={onKey}
						/>
						<Legend />
					</>
				:	<>
						<div
							className='space-y-1 text-center'
							role='status'
							data-result={game.status}
						>
							<p className={`text-lg font-semibold ${game.status === "won" ? "text-success" : "text-text-primary"}`}>
								{game.status === "won" ?
									`You got it in ${guessCount} ${guessCount === 1 ? "guess" : "guesses"}!`
								:	"Out of guesses"}
							</p>
							<p className='text-text-secondary'>
								The word was{" "}
								<strong
									className='font-semibold uppercase tracking-wide text-text-primary'
									data-answer
								>
									{game.answer}
								</strong>
								.
							</p>
						</div>

						{stats && (
							<Stats
								stats={stats}
								highlight={game.status === "won" ? guessCount : null}
							/>
						)}

						<div className='flex flex-col gap-2 sm:flex-row'>
							<button
								type='button'
								onClick={playAgain}
								disabled={start.isPending || start.isSuccess}
								className='flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-brand py-3 px-6 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60'
								style={{ boxShadow: "var(--shadow-brand)" }}
							>
								<FiRefreshCw className='h-4 w-4' />
								{start.isPending || start.isSuccess ? "Starting…" : "New word"}
							</button>
							<Link
								href='/games'
								className='flex-1 inline-flex items-center justify-center rounded-xl border border-surface-border py-3 px-6 text-sm font-semibold text-text-primary hover:bg-surface-hover transition-colors'
							>
								Back to games
							</Link>
						</div>
						{start.isError && (
							<p
								className='text-center text-sm text-danger'
								role='alert'
							>
								Couldn&apos;t start a new game. {start.error.message}
							</p>
						)}
					</>
				}
			</div>
		);
	}

	return <GameFrame>{body}</GameFrame>;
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
