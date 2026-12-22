// Run: npx tsx --test src/features/memory-match/engine/engine.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { MemoryMatchGameDifficulty, MemoryMatchGameRoom } from "@/features/memory-match/types";
import { isDifficulty, memoryMatchEngine as engine, toView } from "./index";

function room(difficulty: MemoryMatchGameDifficulty = "easy"): MemoryMatchGameRoom {
	const waiting = engine.createGame({ gameId: "g", hostId: "ann", hostUsername: "Ann", hostAvatar: "", difficulty });
	return engine.addPlayerToGame(waiting, "ben", "Ben", "");
}
function flip(game: MemoryMatchGameRoom, cardId: number, playerId = game.currentTurn): MemoryMatchGameRoom {
	const result = engine.processMove(game, { cardId, version: game.version }, playerId);
	assert.ok(result.success, result.success ? "" : result.error.type);
	return result.game;
}
function refused(game: MemoryMatchGameRoom, cardId: number, playerId: string, version = game.version) {
	const result = engine.processMove(game, { cardId, version }, playerId);
	return result.success ? "accepted" : result.error.type;
}
const twinOf = (game: MemoryMatchGameRoom, id: number) =>
	game.cards.find((c) => c.id !== id && c.word === game.cards[id].word)!.id;
const strangerOf = (game: MemoryMatchGameRoom, id: number) =>
	game.cards.find((c) => c.word !== game.cards[id].word && !c.isMatched)!.id;
const closed = (game: MemoryMatchGameRoom) => game.cards.find((c) => !c.isMatched && !c.isFlipped)!.id;
const takePair = (game: MemoryMatchGameRoom) => {
	const id = closed(game);
	return flip(flip(game, id), twinOf(game, id));
};
const missPair = (game: MemoryMatchGameRoom) => {
	const id = closed(game);
	return flip(flip(game, id), strangerOf(game, id));
};

test("each difficulty deals its pairs, every picture exactly twice", () => {
	for (const [difficulty, pairs] of [["easy", 8], ["medium", 12], ["hard", 16]] as const) {
		const { cards } = room(difficulty);
		assert.equal(cards.length, pairs * 2);
		assert.equal(new Set(cards.map((c) => c.word)).size, pairs);
		cards.forEach((c, i) => assert.equal(c.id, i));
		for (const c of cards) assert.equal(cards.filter((o) => o.word === c.word).length, 2);
	}
	assert.ok(isDifficulty("hard"));
	for (const bad of ["insane", "", null, undefined, 1, "constructor", "toString"]) assert.ok(!isDifficulty(bad));
});

test("a pair stays open, scores, and the player goes on", () => {
	const start = room();
	const game = takePair(start);
	assert.equal(game.currentTurn, "ann");
	assert.equal(game.players[0].score, 1);
	assert.equal(game.moves, 1);
	assert.equal(game.cards.filter((c) => c.isMatched).length, 2);
	assert.equal(game.lastPair?.matched, true);
	assert.equal(game.version, start.version + 2);
});

test("two different cards close again and the turn passes; the pair is told to both", () => {
	const start = room();
	const other = strangerOf(start, 0);
	const game = flip(flip(start, 0), other);
	assert.equal(game.currentTurn, "ben");
	assert.ok(game.cards.every((c) => !c.isFlipped && !c.isMatched));
	assert.deepEqual(game.lastPair, { cards: [0, other], words: [start.cards[0].word, start.cards[other].word], matched: false });
	assert.equal(flip(game, 0).lastPair, null);
});

test("moves that aren't allowed", () => {
	const game = room();
	assert.equal(refused(game, 0, "eve"), "not_a_player");
	assert.equal(refused(game, 0, "ben"), "not_your_turn");
	assert.equal(refused(game, 0, "ann", game.version - 1), "stale_move");
	for (const id of [-1, 16, 1.5, NaN]) assert.equal(refused(game, id, "ann"), "invalid_card");
	assert.equal(refused(flip(game, 3), 3, "ann"), "card_open");
	const waiting = engine.createGame({ gameId: "g", hostId: "ann", hostUsername: "Ann", hostAvatar: "", difficulty: "easy" });
	assert.equal(refused(waiting, 0, "ann"), "game_not_in_progress");
});

test("cards that are face down go out without their picture", () => {
	const paired = takePair(room());
	const game = flip(paired, closed(paired));
	const view = toView(game);
	for (const card of view.cards) {
		const real = game.cards[card.id];
		assert.equal(card.word, real.isMatched || real.isFlipped ? real.word : null);
	}
	assert.equal(view.cards.filter((c) => c.word).length, 3);
	const hidden = game.cards.filter((c) => !c.isMatched && !c.isFlipped && c.word !== game.cards.find((o) => o.isFlipped && !o.isMatched)!.word);
	for (const card of hidden) assert.ok(!JSON.stringify(view).includes(`"${card.word}"`));
});

test("the whole round: winner, draw, and nothing more after the end", () => {
	let game = room();
	while (game.status === "in-progress") game = takePair(game);
	assert.equal(game.players[0].score, 8);
	assert.equal(game.players[0].wins, 1);
	assert.equal(game.draws, 0);
	assert.equal(refused(game, 0, "ann"), "game_not_in_progress");

	let even = room();
	for (let i = 0; i < 4; i++) even = takePair(even);
	even = missPair(even);
	while (even.status === "in-progress") even = takePair(even);
	assert.deepEqual(even.players.map((p) => [p.score, p.wins]), [[4, 0], [4, 0]]);
	assert.equal(even.draws, 1);
});

test("rematch: new cards, scores back to 0, wins kept, the other player starts, and only once", () => {
	let game = room();
	assert.equal(engine.startRematch(game, "ann", 1).success, false);
	while (game.status === "in-progress") game = takePair(game);
	assert.equal(engine.startRematch(game, "eve", 1).success, false);

	const result = engine.startRematch(game, "ann", 1);
	assert.ok(result.success);
	const next = result.game;
	assert.equal(next.round, 2);
	assert.equal(next.currentTurn, "ben");
	assert.deepEqual(next.players.map((p) => [p.score, p.wins]), [[0, 1], [0, 0]]);
	assert.ok(next.cards.every((c) => !c.isFlipped && !c.isMatched));

	const again = engine.startRematch(next, "ben", 1);
	assert.ok(again.success && again.game === next);
});

test("a third player doesn't get in", () => {
	const game = room();
	assert.equal(engine.canJoinGame(game, "eve"), false);
	assert.equal(engine.addPlayerToGame(game, "eve", "Eve", ""), game);
	assert.equal(engine.addPlayerToGame(game, "ann", "Ann", ""), game);
});
