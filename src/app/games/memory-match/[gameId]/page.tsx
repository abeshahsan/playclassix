"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import {
	Card,
	ConnectionNotice,
	GameCompleteModal,
	GameStatusBar,
	LoadingGame,
	Notice,
	Panel,
	Problem,
	ProblemAction,
	WaitingScreen,
} from "@/features/memory-match/components";
import { cardImage, MEMORY_MATCH_CARD_SLUGS } from "@/features/memory-match/engine/constants";
import {
	useMemoryMatchGame,
	useMemoryMatchMove,
	useMemoryMatchRematch,
	useOpponentOffline,
	useShowingPair,
} from "@/features/memory-match/hooks";
import { useGamer } from "@/shared/hooks/useGamer";
import { ApiError } from "@/shared/utils/api-request";

const NEW_GAME: ProblemAction = { label: "Start a new game", href: "/games/memory-match/new-game" };
const RELOAD: ProblemAction = { label: "Reload", onClick: () => window.location.reload() };

export default function MemoryMatchGamePage() {
	const gameId = useParams<{ gameId: string }>().gameId;
	const { data: gamer, isPending: gamerPending } = useGamer();
	const myId = gamer?.id;

	const { query: gameQuery, connectionLost, onlineIds, liveFailed } = useMemoryMatchGame(gameId, !!myId);
	const move = useMemoryMatchMove(gameId);
	const rematch = useMemoryMatchRematch(gameId);
	const game = gameQuery.data;
	const opponentId = game?.players.find((p) => p.id !== myId)?.id;
	const opponentOffline = useOpponentOffline(onlineIds, opponentId, connectionLost);
	const showingPair = useShowingPair(game);

	const canPlay =
		!!game && !!myId && game.status === "in-progress" && game.currentTurn === myId && !move.isPending && !showingPair;

	// `move.isPending` only changes on the next render; a fast double click lands before that.
	// The ref blocks a second move at once.
	const moving = useRef(false);
	const { mutate } = move;
	const play = useCallback(
		(cardId: number) => {
			if (!game || !canPlay || moving.current) return;
			moving.current = true;
			mutate({ cardId, version: game.version }, { onSettled: () => (moving.current = false) });
		},
		[game, canPlay, mutate],
	);

	// A card's picture is only known once it's turned over. With all of them in the browser's cache (about
	// 100 KB, the same for every game), it shows at once.
	const loaded = !!game;
	useEffect(() => {
		if (!loaded) return;
		for (const word of MEMORY_MATCH_CARD_SLUGS) new Image().src = cardImage(word);
	}, [loaded]);

	// The room is gone from the server (expired after 2 h idle). Any request can be the one that finds out:
	// a move, a rematch, or a background refetch while the old board is still on screen.
	const gone = [gameQuery.error, move.error, rematch.error].some(
		(error) => error instanceof ApiError && error.status === 404,
	);

	let problem: { text: string; action: ProblemAction } | null = null;
	if (!gamerPending && !myId) {
		problem = { text: "Couldn't load your player. Check your connection and reload the page.", action: RELOAD };
	} else if (gone && game) {
		// Seen before, so it expired. (A link that never worked falls to the load error below.)
		problem = { text: "This game has expired. Games end after 2 hours without a move.", action: NEW_GAME };
	} else if (gameQuery.isError && !game) {
		const apiError = gameQuery.error instanceof ApiError ? gameQuery.error : null;
		problem = {
			text: apiError?.message ?? "Couldn't load the game. Try again.",
			action:
				// Connection or server trouble may pass; anything else (gone, full) needs a different game.
				!apiError || apiError.retryable ?
					{ label: "Try again", onClick: () => gameQuery.refetch(), busy: gameQuery.isFetching }
				: apiError.status === 401 ? RELOAD
				: NEW_GAME,
		};
	}
	if (problem) {
		return (
			<Panel>
				<Problem {...problem} />
			</Panel>
		);
	}

	if (!game || !myId) return <LoadingGame />;

	const notice = (
		<ConnectionNotice
			lost={connectionLost}
			failed={liveFailed}
		/>
	);
	if (game.status === "waiting") {
		return (
			<WaitingScreen
				game={game}
				notice={notice}
			/>
		);
	}

	// Two cards that didn't match stay open for a moment; until then it still counts as the last player's turn.
	const mismatch = showingPair && game.lastPair && !game.lastPair.matched ? game.lastPair : null;
	const turnId = mismatch ? (game.players.find((p) => p.id !== game.currentTurn)?.id ?? game.currentTurn) : game.currentTurn;

	// Dynamic styling based on number of cards
	const cardCount = game.cards.length;
	const getLayoutClasses = () => {
		if (cardCount <= 16) {
			// Easy: 16 cards (4x4)
			return {
				container: "max-w-xl",
				grid: "gap-2 sm:gap-3",
				padding: "py-4",
			};
		} else if (cardCount <= 24) {
			// Medium: 24 cards (4x6)
			return {
				container: "max-w-md",
				grid: "gap-1.5 sm:gap-2",
				padding: "py-3",
			};
		} else {
			// Hard: 32 cards (4x8)
			return {
				container: "max-w-sm",
				grid: "gap-1 sm:gap-1.5",
				padding: "py-2",
			};
		}
	};

	const layout = getLayoutClasses();

	return (
		<div
			className={`min-h-screen bg-bg-primary ${layout.padding} px-3 sm:px-4`}
			style={{
				backgroundImage: "url(/assets/ui/game-bg-tile-800.webp)",
				backgroundSize: "400px 400px",
				backgroundRepeat: "repeat",
			}}
		>
			<div className={`${layout.container} mx-auto`}>
				{/* Header */}
				<div className='flex items-center justify-between mb-3 sm:mb-4'>
					<div className='flex items-center gap-2'>
						{/* eslint-disable-next-line @next/next/no-img-element */}
						<img
							src='/assets/logos/logo-icon-only-64.png'
							alt=''
							className='w-7 h-7 rounded-md'
						/>
						<h1 className='text-xl font-bold text-white'>Memory Match</h1>
					</div>
					<div className='w-16' />
				</div>

				{notice}

				<GameStatusBar
					game={game}
					myId={myId}
					turnId={turnId}
					opponentOffline={opponentOffline}
				/>

				{/* Only while the board is still the one the failed move was made on. */}
				{move.isError && move.variables?.version === game.version && (
					<Notice
						tone='danger'
						role='alert'
					>
						{move.error.message}
					</Notice>
				)}

				{/* Card Grid */}
				<div
					className={`grid grid-cols-4 ${layout.grid}`}
					style={{ perspective: "1000px" }}
				>
					{game.cards.map((card) => {
						const shown = mismatch ? mismatch.cards.indexOf(card.id) : -1;
						return (
							<Card
								// New cards every round, so nothing is left of the last round's pictures.
								key={`${game.round}-${card.id}`}
								id={card.id}
								word={mismatch && shown >= 0 ? mismatch.words[shown] : card.word}
								open={card.isFlipped || card.isMatched || shown >= 0}
								matched={card.isMatched}
								canPlay={canPlay}
								onPlay={play}
							/>
						);
					})}
				</div>

				{game.status === "completed" && !showingPair && (
					<GameCompleteModal
						game={game}
						myId={myId}
						onRematch={() => rematch.mutate(game.round)}
						rematchPending={rematch.isPending}
						rematchError={rematch.isError && rematch.variables === game.round ? rematch.error.message : null}
					/>
				)}
			</div>
		</div>
	);
}
