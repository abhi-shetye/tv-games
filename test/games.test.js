import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shuffle, rankBy } from '../kit/rules.js';
import { GAMES } from '../games/index.js';
import * as Q from '../games/quiz/rules.js';
import * as B from '../games/bluff/rules.js';
import * as L from '../games/ludo/rules.js';
import * as D from '../games/draw-guess/rules.js';

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;

test('kit: shuffle keeps every item, rankBy groups ties best first', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], seeded()).sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(rankBy(new Map([['a', 5], ['b', 9], ['c', 5], ['d', 0]])), [['b'], ['a', 'c'], ['d']]);
});

test('game list: ids are unique and the player counts make sense', () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  for (const g of GAMES) assert.ok(g.name && g.blurb && g.min >= 1 && g.max >= g.min && g.max <= 16, g.id);
});

// ---------- Quiz ----------

test('quiz: every question in the pack is valid and none is there twice', () => {
  const pack = json('../games/quiz/packs/general.json');
  assert.ok(pack.length >= 150, `only ${pack.length} questions`);
  for (const x of pack) assert.ok(Q.validQuestion(x), `bad question: ${JSON.stringify(x)}`);
  assert.equal(new Set(pack.map((x) => x.q)).size, pack.length);
});

test('quiz: picked questions keep the right answer when the options are shuffled', () => {
  const pack = [{ q: 'One?', options: ['a', 'b', 'c', 'd'], answer: 2 }, { q: 'Bad', options: ['a', 'a', 'c', 'd'], answer: 0 }, { q: 'Two?', options: ['w', 'x', 'y', 'z'], answer: 0 }];
  const picked = Q.pickQuestions(pack, 10, seeded(7));
  assert.equal(picked.length, 2); // the bad one is left out
  for (const x of picked) assert.equal(x.options[x.answer], x.q === 'One?' ? 'c' : 'w');
  assert.equal(Q.pickQuestions('nonsense').length, 0);
});

test('quiz: right and fast scores most, wrong scores nothing', () => {
  assert.equal(Q.score(false, 15000), 0);
  assert.equal(Q.score(true, 15000), 1000);
  assert.equal(Q.score(true, 0), 500);
  assert.equal(Q.score(true, -200), 500); // an answer that arrives just after the bell
  assert.ok(Q.score(true, 9000) > Q.score(true, 3000));
});

// ---------- Bluff ----------

test('bluff: all 52 cards are dealt, as evenly as they go', () => {
  const s = B.newGame(['a', 'b', 'c'], seeded(3));
  const all = Object.values(s.hands).flat();
  assert.equal(new Set(all).size, 52);
  assert.deepEqual(Object.values(s.hands).map((h) => h.length), [18, 17, 17]);
  assert.equal(B.cardName(0), 'Ace of spades');
  assert.equal(B.cardName(51), 'King of clubs');
  assert.equal(B.rankName(5), 'Sixes');
  assert.equal(B.rankName(11, 1), 'Queen');
});

test('bluff: a play must be 1 to 4 of your own cards, on your turn', () => {
  const s = B.newGame(['a', 'b', 'c'], seeded(3));
  const [c1, c2, c3, c4, c5] = s.hands.a;
  assert.equal(B.play(s, 'b', [s.hands.b[0]]), false); // not b's turn
  assert.equal(B.play(s, 'a', []), false);
  assert.equal(B.play(s, 'a', [c1, c2, c3, c4, c5]), false); // five cards
  assert.equal(B.play(s, 'a', [c1, c1]), false); // the same card twice
  assert.equal(B.play(s, 'a', [s.hands.b[0]]), false); // someone else's card
  assert.equal(B.play(s, 'a', 'c1'), false);
  assert.equal(s.pile.length, 0);
  assert.equal(B.play(s, 'a', [c1, c2]), true);
  assert.equal(s.hands.a.length, 16);
  assert.equal(B.toPlay(s), 'b');
  assert.equal(B.needRank(s), 1); // Aces were claimed, Twos are next
});

test('bluff: a call sends the pile to the liar, or to the caller when the play was honest', () => {
  const s = B.newGame(['a', 'b', 'c'], seeded(3));
  s.hands = { a: [0, 13, 5], b: [1, 20], c: [30] }; // a holds two Aces and a Six
  assert.equal(B.play(s, 'a', [0, 13]), true); // two real Aces
  assert.equal(B.call(s, 'a'), null); // you cannot call yourself
  const honest = B.call(s, 'c');
  assert.deepEqual([honest.lied, honest.loser, honest.took], [false, 'c', 2]);
  assert.deepEqual(s.hands.c, [0, 13, 30]);
  assert.equal(B.call(s, 'b'), null); // nothing left to call

  assert.equal(B.play(s, 'b', [20]), true); // claims a Two, plays an Eight
  const lie = B.call(s, 'a');
  assert.deepEqual([lie.lied, lie.loser, lie.accused], [true, 'b', 'b']);
  assert.deepEqual(s.hands.b, [1, 20]);
  assert.equal(s.winner, null);
});

test('bluff: the last cards win if honest or if nobody calls, and a skip keeps the rank', () => {
  const s = B.newGame(['a', 'b', 'c'], seeded(3));
  s.hands = { a: [0], b: [1, 2], c: [30, 31] };
  assert.equal(B.skip(s), true);
  assert.equal(B.toPlay(s), 'b');
  assert.equal(B.needRank(s), 0); // b now claims the Aces
  B.skip(s); B.skip(s); // round to a again
  assert.equal(B.play(s, 'a', [0]), true);
  assert.equal(B.goingOut(s), true);
  assert.equal(B.play(s, 'b', [1]), false); // no play until a's last card is settled
  assert.equal(B.skip(s), false);
  assert.equal(B.settle(s), 'a');
  assert.deepEqual(B.ranking(s), [['a'], ['b', 'c']]);

  const t = B.newGame(['a', 'b', 'c'], seeded(3));
  t.hands = { a: [5], b: [1, 2], c: [30, 31] };
  B.play(t, 'a', [5]); // a lie: a Six played as an Ace
  assert.equal(B.call(t, 'b').loser, 'a');
  assert.equal(t.winner, null);
  assert.deepEqual(t.hands.a, [5]);

  const u = B.newGame(['a', 'b', 'c'], seeded(3));
  u.hands = { a: [0], b: [1, 2], c: [30, 31] };
  B.play(u, 'a', [0]);
  assert.equal(B.call(u, 'b').loser, 'b'); // honest last card, called anyway
  assert.equal(u.winner, 'a');
});

// ---------- Ludo ----------

test('ludo: the loop is 52 different squares, each next to the one before', () => {
  assert.equal(L.TRACK.length, 52);
  assert.equal(new Set(L.TRACK.map(String)).size, 52);
  L.TRACK.forEach(([x, y], i) => {
    const [px, py] = L.TRACK[(i + 51) % 52];
    assert.ok(Math.max(Math.abs(x - px), Math.abs(y - py)) === 1, `square ${i}`);
    assert.ok(x >= 0 && x <= 14 && y >= 0 && y <= 14);
  });
  // Every corner's start square, home column and yard is corner 0's, turned.
  assert.deepEqual([0, 1, 2, 3].map((q) => L.spot(q, 0, 0)), [[1.5, 6.5], [8.5, 1.5], [13.5, 8.5], [6.5, 13.5]]);
  assert.deepEqual([0, 1, 2, 3].map((q) => L.spot(q, 51, 0)), [[1.5, 7.5], [7.5, 1.5], [13.5, 7.5], [7.5, 13.5]]);
  assert.deepEqual([0, 1, 2, 3].map((q) => L.spot(q, -1, 0)), [[2, 2], [13, 2], [13, 13], [2, 13]]);
  assert.deepEqual(L.spot(0, 50, 0), [0.5, 7.5]); // the square in front of corner 0's home column
});

test('ludo: a six leaves the yard, and home needs the exact roll', () => {
  assert.equal(L.target(-1, 5), null);
  assert.equal(L.target(-1, 6), 0);
  assert.equal(L.target(10, 4), 14);
  assert.equal(L.target(54, 2), L.HOME);
  assert.equal(L.target(54, 3), null);
  assert.equal(L.target(L.HOME, 1), null);
  const s = L.newGame(4);
  assert.deepEqual(L.legalMoves(s, 3), []);
  assert.deepEqual(L.legalMoves(s, 6), [0]); // four pieces in the yard are one choice
  s.pieces[0] = [-1, 7, 7, 55];
  assert.deepEqual(L.legalMoves(s, 1), [1, 3]);
  assert.deepEqual(L.legalMoves(s, 6), [0, 1]);
});

test('ludo: landing on a rival sends it back, but not on a safe square', () => {
  const s = L.newGame(4); // corners 0, 1, 2, 3 start on loop squares 0, 13, 26, 39
  s.pieces[0][0] = 10; // loop square 10
  s.pieces[1][0] = 49; // (13 + 49) % 52 = loop square 10
  s.pieces[1][1] = 49;
  s.turn = 2;
  s.pieces[2][0] = 32; // (26 + 32) % 52 = 6
  const res = L.move(s, 0, 4); // lands on loop square 10
  assert.equal(res.captured.length, 3);
  assert.deepEqual([s.pieces[0][0], s.pieces[1][0], s.pieces[1][1]], [-1, -1, -1]);

  s.pieces[0][1] = 8; // a safe square
  s.pieces[2][1] = 30; // (26 + 30) % 52 = 4
  assert.equal(L.hitsAt(s, 2, 34).length, 0); // 26 + 34 = loop square 8: safe
  assert.equal(L.move(s, 1, 4).captured.length, 0);
  assert.equal(s.pieces[0][1], 8);
  assert.equal(L.hitsAt(s, 2, 52).length, 0); // nobody is hit in a home column
});

test('ludo: a six rolls again, the third six loses the turn, and four pieces home win', () => {
  const s = L.newGame(2);
  assert.deepEqual(s.corners, [0, 2]); // two players sit opposite each other
  assert.equal(L.endRoll(s, 6), true);
  assert.equal(L.endRoll(s, 6), true);
  assert.equal(L.forfeits(s, 6), true);
  assert.equal(L.forfeits(s, 5), false);
  assert.equal(L.endRoll(s, 6), false);
  assert.deepEqual([s.turn, s.sixes], [1, 0]);
  assert.equal(L.endRoll(s, 3), false);
  assert.equal(s.turn, 0);

  s.pieces[0] = [L.HOME, L.HOME, L.HOME, 53];
  assert.equal(L.won(s, 0), false);
  assert.equal(L.move(s, 3, 3).home, true);
  assert.equal(L.won(s, 0), true);
  assert.ok(L.progress(s, 0) > L.progress(s, 1));
});

// ---------- Draw & Guess ----------

test('draw & guess: the word list has 200 different words that fit the game', () => {
  const words = json('../games/draw-guess/words/general.json');
  assert.ok(words.length >= 200, `only ${words.length} words`);
  assert.equal(new Set(words.map(D.squash)).size, words.length);
  for (const w of words) assert.match(w, /^[a-z]+( [a-z]+)*$/, w);
});

test('draw & guess: guesses are judged without fuss about case, spaces or a plural', () => {
  assert.equal(D.judge('  Ice-Cream! ', 'ice cream'), 'right');
  assert.equal(D.judge('grape', 'grapes'), 'right');
  assert.equal(D.judge('cats', 'cat'), 'right');
  assert.equal(D.judge('elephent', 'elephant'), 'close');
  assert.equal(D.judge('cot', 'cat'), 'wrong'); // short words get no "close"
  assert.equal(D.judge('', 'cat'), 'wrong');
  assert.equal(D.judge(null, 'cat'), 'wrong');
  assert.equal(D.judge('x'.repeat(500), 'cat'), 'wrong');
  assert.equal(D.hint('ice cream'), '___ _____');
  assert.equal(D.tidy('  a\n\tb  '), 'a b');
  assert.equal(D.tidy('y'.repeat(90)).length, 40);
});

test('draw & guess: a fast guess scores more, and small groups draw twice', () => {
  assert.equal(D.guessPoints(D.DRAW_MS), 500);
  assert.equal(D.guessPoints(0), 200);
  assert.equal(D.guessPoints(-50), 200);
  assert.ok(D.guessPoints(60000) > D.guessPoints(10000));
  assert.deepEqual([3, 4, 5, 16].map(D.roundsFor), [2, 2, 1, 1]);
});

test('draw & guess: pen points from a phone are checked and kept inside the paper', () => {
  const strokes = [];
  assert.deepEqual(D.addInk(strokes, { n: 1, s: [0.1, 0.2, 5, -3] }).from, 0);
  assert.deepEqual(strokes, [[0.1, 0.2, 1, 0]]);
  assert.equal(D.addInk(strokes, { n: 0, s: [0.12345, 0.5] }).from, 4);
  assert.deepEqual(strokes[0].slice(4), [0.123, 0.5]);
  D.addInk(strokes, { n: 1, s: [0.5, 0.5] });
  assert.equal(strokes.length, 2);
  for (const bad of [null, {}, { s: 'no' }, { s: [0.1] }, { s: [0.1, 'x'] }, { s: [0.1, NaN] }, { s: [0.1, Infinity] }, { s: Array(D.MAX_BATCH + 2).fill(0.5) }]) {
    assert.equal(D.addInk(strokes, bad), null);
  }
  assert.equal(strokes.length, 2);
});
