"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { useGamer } from "@/shared/hooks/useGamer";
import { ApiError } from "@/shared/utils/api-request";
import { GameFrame, LetterSlots, LiveSketch, Problem, Results, RoundHeader } from "@/features/guess-the-drawing/components";
import { MAX_GUESS_LENGTH, ROUND_MS } from "@/features/guess-the-drawing/engine/constants";
import {
	ReceivedReply,
	useElapsed,
	useFetchWhenDue,
	useGuess,
	useGuessTheDrawingGame,
	useNextRound,
	useSkipRound,
	useStartGuessTheDrawing,
} from "@/features/guess-the-drawing/hooks";
import { RoundView, WrongGuess } from "@/features/guess-the-drawing/types";

const ASK_AGAIN_MS = 3_000;
const NEW_GAME = "/games/guess-the-drawing/new-game";

export default function GuessTheDrawingGamePage() {
	const gameId = useParams<{ gameId: string }>().gameId;
	const { data: gamer, isPending: gamerPending } = useGamer();
	const gameQuery = useGuessTheDrawingGame(gameId, !!gamer?.id);
	const { data, error, refetch } = gameQuery;
	// Asking again while a slow request is still on its way must not cancel it.
	const refresh = useCallback(() => void refetch({ cancelRefetch: false }), [refetch]);

	let body: React.ReactNode;
	if (!gamerPending && !gamer?.id) {
		body = (
			<Problem
				text="Couldn't load your player. Check your connection and reload the page."
				action={{ label: "Reload", onClick: () => window.location.reload() }}
			/>
		);
	} else if (data) {
		body = (
			<Play
				// A new game starts with a clean screen.
				key={gameId}
				data={data}
				refresh={refresh}
				gone={isGone(error)}
			/>
		);
	} else if (error) {
		const final = error instanceof ApiError && !error.retryable;
		body = (
			<Problem
				text={error.message}
				action={
					!final ? { label: "Try again", onClick: () => gameQuery.refetch(), busy: gameQuery.isFetching }
					: error.status === 401 ? { label: "Reload", onClick: () => window.location.reload() }
					: { label: "Start a new game", href: NEW_GAME }
				}
			/>
		);
	} else {
		body = <p className='py-10 text-center text-text-secondary'>Loading game…</p>;
	}

	return <GameFrame>{body}</GameFrame>;
}

const isGone = (error: unknown) => error instanceof ApiError && error.status === 404;

const BUTTON =
	"inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-text-inverse hover:bg-brand-hover transition-colors disabled:opacity-60";
const QUIET_BUTTON =
	"inline-flex items-center justify-center rounded-xl border border-surface-border px-6 py-3 text-sm font-semibold text-text-primary hover:bg-surface-hover transition-colors disabled:opacity-60";

function Play({ data, refresh, gone }: { data: ReceivedReply; refresh: () => void; gone: boolean }) {
	const router = useRouter();
	const { game, stats } = data;
	const { round } = game;

	const next = useNextRound(game.gameId);
	const start = useStartGuessTheDrawing();
	const [expired, setExpired] = useState(false);
	// The last drawing's word is shown first, then the results. Opening a finished game goes straight to them.
	const [showResults, setShowResults] = useState(game.status === "finished");

	const elapsed = useElapsed(data);
	const overdue = useFetchWhenDue(data, elapsed, refresh);

	if (gone || expired || isGone(next.error)) {
		return (
			<Problem
				text='This game has expired. Games end a day after the last guess.'
				action={{ label: "Start a new game", href: NEW_GAME }}
			/>
		);
	}

	if (showResults) {
		const busy = start.isPending || start.isSuccess;
		return (
			<div className='space-y-6'>
				<Results
					game={game}
					stats={stats}
				/>
				<div className='flex flex-col gap-2 sm:flex-row'>
					<button
						type='button'
						onClick={() =>
							start.mutate(undefined, {
								onSuccess: (reply) => router.push(`/games/guess-the-drawing/${reply.game.gameId}`),
							})
						}
						disabled={busy}
						className={`flex-1 ${BUTTON}`}
						style={{ boxShadow: "var(--shadow-brand)" }}
					>
						<FiRefreshCw className='h-4 w-4' />
						{busy ? "Starting…" : "New game"}
					</button>
					<Link
						href='/games'
						className={`flex-1 ${QUIET_BUTTON}`}
					>
						Back to games
					</Link>
				</div>
				{start.isError && <ActionError text={`Couldn't start a new game. ${start.error.message}`} />}
			</div>
		);
	}

	return (
		<div
			className='space-y-3 sm:space-y-4'
			data-round={round.index}
		>
			<RoundHeader
				game={game}
				elapsed={elapsed}
			/>
			<LiveSketch data={data} />
			{round.outcome ?
				<>
					<RoundOver round={round} />
					<NextButton
						label={game.status === "finished" ? "See results" : "Next drawing"}
						busy={next.isPending}
						onClick={() => (game.status === "finished" ? setShowResults(true) : next.mutate(round.index))}
					/>
					{next.isError && next.variables === round.index && <ActionError text={next.error.message} />}
				</>
			:	<Guessing
					// A new sketch starts with an empty box and no old message.
					key={round.index}
					gameId={game.gameId}
					round={round}
					elapsed={elapsed}
					overdue={overdue}
					onGone={() => setExpired(true)}
				/>
			}
		</div>
	);
}

interface GuessingProps {
	gameId: string;
	round: RoundView;
	elapsed: number;
	/** The drawing or the hint should be here by now, but the server hasn't answered. */
	overdue: boolean;
	onGone: () => void;
}

/** The word's blanks, the guess box and Skip, while the round is on. */
function Guessing({ gameId, round, elapsed, overdue, onGone }: GuessingProps) {
	const guess = useGuess(gameId);
	const skip = useSkipRound(gameId);
	const [text, setText] = useState("");
	const [message, setMessage] = useState<{ text: string; tone: "plain" | "close" | "error" } | null>(null);
	// The guess the message is about; the ones before it are listed under the box.
	const [judged, setJudged] = useState<string | null>(null);
	// Sent, but no answer came back. It may still have counted.
	const [unanswered, setUnanswered] = useState<string | null>(null);

	const timeUp = elapsed >= ROUND_MS;

	function showJudged(wrong: WrongGuess) {
		setJudged(wrong.text);
		setMessage(
			wrong.close ? { text: `“${wrong.text}” is close`, tone: "close" } : { text: `Not “${wrong.text}”`, tone: "plain" },
		);
	}

	// It did count, and only the reply got lost: show the answer after all, and empty the box again.
	const counted = unanswered !== null && round.wrongGuesses.find((wrong) => wrong.text === unanswered);
	if (counted) {
		setUnanswered(null);
		showJudged(counted);
		if (text === unanswered) setText("");
	}

	function fail(error: Error) {
		if (isGone(error)) onGone();
		else setMessage({ text: error.message, tone: "error" });
	}

	function endRound() {
		if (!skip.isPending) skip.mutate({ round: round.index, timeUp }, { onError: fail });
	}
	// The timer reached zero: ask the server to end the round, and keep asking if it can't be reached.
	const endRoundRef = useRef(endRound);
	useEffect(() => {
		endRoundRef.current = endRound;
	});
	useEffect(() => {
		if (!timeUp) return;
		endRoundRef.current();
		const timer = setInterval(() => endRoundRef.current(), ASK_AGAIN_MS);
		return () => clearInterval(timer);
	}, [timeUp]);

	function submit(event: FormEvent) {
		event.preventDefault();
		// The same clean-up as on the server, so the two can be compared.
		const sent = text.trim().replace(/\s+/g, " ");
		if (!sent || timeUp) return;
		setText("");
		setMessage(null);
		setJudged(null);
		setUnanswered(null);
		guess.mutate(
			{ round: round.index, guess: sent },
			{
				onSuccess: (reply) => {
					const last = reply.game.round.wrongGuesses.at(-1);
					if (reply.game.round.index !== round.index || reply.game.round.outcome || !last) return;
					showJudged(last);
				},
				onError: (error) => {
					fail(error);
					if (!(error instanceof ApiError)) return;
					// Not judged, as far as we know: give the word back, unless the next one is already being typed.
					if (error.retryable || error.status === 429) setText((now) => now || sent);
					if (error.retryable) setUnanswered(sent);
				},
			},
		);
	}

	const tried = round.wrongGuesses.filter((wrong) => wrong.text !== judged).reverse();
	const shown = message ?? (overdue ? { text: "Connection trouble. The drawing goes on when it's back.", tone: "error" as const } : null);
	const tone = { plain: "text-text-secondary", close: "font-semibold text-brand-text", error: "font-medium text-danger" };

	return (
		<>
			<LetterSlots
				letters={round.letters}
				firstLetter={round.firstLetter}
			/>
			<div className='space-y-2'>
				{/* Above the box, where a phone's keyboard can't cover it; always there, so nothing jumps. */}
				<p
					className={`min-h-5 text-center text-sm ${tone[shown?.tone ?? "plain"]}`}
					role='status'
					data-message
				>
					{shown?.text}
				</p>
				<form
					onSubmit={submit}
					className='flex gap-2'
				>
					<input
						value={text}
						onChange={(event) => setText(event.target.value)}
						maxLength={MAX_GUESS_LENGTH}
						placeholder='What is it?'
						aria-label='Your guess'
						enterKeyHint='send'
						autoComplete='off'
						autoCapitalize='none'
						autoCorrect='off'
						spellCheck={false}
						autoFocus
						className='min-w-0 flex-1 rounded-xl border border-surface-border bg-transparent px-4 py-3 text-base text-text-primary placeholder:text-text-secondary focus:border-brand focus:outline-none focus:ring-2 focus:ring-(--ring)'
					/>
					<button
						type='submit'
						// Keeps the focus in the box, so a phone's keyboard stays open.
						onPointerDown={(event) => event.preventDefault()}
						onMouseDown={(event) => event.preventDefault()}
						disabled={timeUp}
						className={BUTTON}
					>
						Guess
					</button>
				</form>
			</div>
			<div className='flex min-h-10 items-center justify-between gap-4 text-sm text-text-secondary'>
				<p
					className='line-clamp-2 min-w-0 wrap-anywhere'
					data-tried
				>
					{tried.length > 0 && `Tried: ${tried.map((wrong) => (wrong.close ? `${wrong.text} (close)` : wrong.text)).join(", ")}`}
				</p>
				<button
					type='button'
					onClick={endRound}
					disabled={skip.isPending}
					className='-mr-3 shrink-0 rounded-lg px-3 py-2 font-semibold text-text-primary hover:bg-surface-hover transition-colors disabled:opacity-60'
				>
					{timeUp ? "Show the word" : "Skip"}
				</button>
			</div>
		</>
	);
}

/** The word, and how the round went. Same height as the blanks and message it takes the place of. */
function RoundOver({ round }: { round: RoundView }) {
	const guessed = round.outcome === "guessed";
	return (
		<div
			className='text-center'
			role='status'
			data-outcome={round.outcome}
		>
			<p
				className='text-2xl font-bold leading-8 text-text-primary'
				data-word
			>
				{round.word}
			</p>
			<p className={`mt-2 text-base font-semibold leading-7 ${guessed ? "text-success" : "text-text-secondary"}`}>
				{guessed ?
					`You got it! ${round.points} points`
				: round.outcome === "skipped" ?
					"Skipped, no points"
				:	"Time's up, no points"}
			</p>
		</div>
	);
}

/**
 * Takes the keyboard focus, so Enter goes on, but only after a moment: someone still typing a guess when the
 * round ends would otherwise press it by accident and never see the word.
 */
function NextButton({ label, busy, onClick }: { label: string; busy: boolean; onClick: () => void }) {
	const ref = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		const timer = setTimeout(() => ref.current?.focus({ preventScroll: true }), 800);
		return () => clearTimeout(timer);
	}, []);
	return (
		<button
			ref={ref}
			type='button'
			onClick={onClick}
			disabled={busy}
			className={`w-full ${BUTTON}`}
		>
			{label}
		</button>
	);
}

function ActionError({ text }: { text: string }) {
	return (
		<p
			className='text-center text-sm font-medium text-danger'
			role='alert'
		>
			{text}
		</p>
	);
}
