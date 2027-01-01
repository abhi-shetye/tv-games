import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { shuffle, rankBy } from '../kit/rules.js';
import { freshFirst, memory } from '../kit/seen.js';
import { GAMES, KINDS } from '../games/index.js';
import { picture, hasPicture } from '../games/thumbs.js';
import * as Q from '../games/quiz/rules.js';
import * as B from '../games/bluff/rules.js';
import * as L from '../games/ludo/rules.js';
import * as D from '../games/draw-guess/rules.js';
import * as C from '../games/chalk-circuit/rules.js';
import { TRACKS } from '../games/chalk-circuit/tracks.js';
import * as TTT from '../games/tic-tac-toe/rules.js';
import * as FR from '../games/four-row/rules.js';
import * as SL from '../games/snakes-ladders/rules.js';
import * as RV from '../games/reversi/rules.js';
import * as DB from '../games/dots-boxes/rules.js';
import * as MM from '../games/memory/rules.js';
import * as CK from '../games/checkers/rules.js';
import * as CH from '../games/chess/rules.js';
import * as SB from '../games/sea-battle/rules.js';
import * as LC from '../games/last-card/rules.js';
import * as RM from '../games/rummy/rules.js';
import * as TP from '../games/teen-patti/rules.js';
import * as TB from '../games/tambola/rules.js';
import * as FL from '../games/flap-race/rules.js';
import * as SN from '../games/snake-arena/rules.js';
import * as AH from '../games/air-hockey/rules.js';
import * as TK from '../games/tank-battle/rules.js';
import * as BM from '../games/bomb-maze/rules.js';
import * as CR from '../games/carrom/rules.js';
import * as CD from '../games/city-deeds/rules.js';

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;

test('kit: shuffle keeps every item, rankBy groups ties best first', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], seeded()).sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(rankBy(new Map([['a', 5], ['b', 9], ['c', 5], ['d', 0]])), [['b'], ['a', 'c'], ['d']]);
});

test('game list: ids are unique and the player counts make sense', () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  for (const g of GAMES) assert.ok(g.name && g.blurb && g.min >= 1 && g.max >= g.min && g.max <= 16 && KINDS.some(([kind]) => kind === g.kind), g.id);
  for (const g of GAMES) for (const side of ['tv', 'phone']) assert.ok(existsSync(new URL(`../games/${g.id}/${side}.js`, import.meta.url)), `${g.id}/${side}.js`);
});

test('game list: every game has its picture', () => {
  for (const g of GAMES) {
    assert.ok(hasPicture(g.id), `${g.id} has no picture in games/thumbs.js`);
    assert.doesNotMatch(picture(g), /NaN|undefined|null/, g.id);
  }
  assert.match(picture({ id: 'not-a-game', name: 'Zebra' }), />Z</); // a game without a picture shows its initial
});

// ---------- what the TV has shown before ----------

test('seen: what was never shown comes first, then what was shown longest ago', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f'];
  const order = freshFirst(list, ['c', 'a', 'x'], String, seeded(3));
  assert.deepEqual([...order].sort(), list, 'nothing is lost or added');
  assert.deepEqual(order.slice(4), ['c', 'a']);
  const m = memory('test'); // Node has no storage: it remembers for as long as it lives
  let shown = [];
  for (let game = 0; game < 3; game++) { const two = m.order(list).slice(0, 2); m.add(two); shown.push(...two); }
  assert.deepEqual([...shown].sort(), list, 'three games of two show all six, none twice');
  assert.deepEqual(m.order(list).slice(0, 2), shown.slice(0, 2), 'then the first two come back');
});

// ---------- Quiz ----------

test('quiz: every question in the pack is valid and none is there twice', () => {
  const pack = json('../games/quiz/packs/general.json');
  assert.ok(pack.length >= 600, `only ${pack.length} questions`);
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

test('draw & guess: the word list has 900 different words that fit the game', () => {
  const words = json('../games/draw-guess/words/general.json');
  assert.ok(words.length >= 900, `only ${words.length} words`);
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

// ---------- Chalk Circuit ----------

// Run a cup with the stand-in driver until `until(cup, events)` is true, for at most `seconds` of game time.
function drive(cup, seconds, until, each) {
  const seen = [];
  for (let step = 0; step < seconds * 60; step++) {
    for (const car of cup.cars) Object.assign(car, C.autoSteer(cup.tracks[cup.race], car));
    each?.(cup);
    C.stepCup(cup);
    seen.push(...cup.events.splice(0));
    if (until(cup, seen)) break;
  }
  return seen;
}

test('chalk circuit: every track fits its box, is evenly sampled, and its grid and dice are on the road', () => {
  assert.ok(TRACKS.length >= C.RACES);
  for (const def of TRACKS) {
    const t = C.buildTrack(def);
    const offRoad = (p) => Math.min(...t.xs.map((x, j) => Math.hypot(p.x - x, p.y - t.ys[j]))) > t.half - 15;
    for (let j = 0; j < t.n; j++) {
      const k = (j + 1) % t.n, gap = Math.hypot(t.xs[k] - t.xs[j], t.ys[k] - t.ys[j]);
      assert.ok(gap > t.step * 0.8 && gap < t.step * 1.05, `${def.name}: the line is not closed and even at sample ${j}`);
      assert.ok(t.xs[j] - t.half >= 0 && t.xs[j] + t.half <= C.BOX.w && t.ys[j] - t.half >= 0 && t.ys[j] + t.half <= C.BOX.h, `${def.name}: the road leaves the box`);
      const bend = Math.abs(Math.atan2(t.tx[j] * t.ty[k] - t.ty[j] * t.tx[k], t.tx[j] * t.tx[k] + t.ty[j] * t.ty[k])); // radians turned in one step
      assert.ok(bend * t.half * 1.25 <= t.step, `${def.name}: a corner near (${Math.round(t.xs[j])}, ${Math.round(t.ys[j])}) is tighter than the road is wide`);
      for (let m = j + 1; m < t.n; m++) { // two stretches of road stay apart, unless they cross at a real angle
        if (Math.min(m - j, t.n - m + j) * t.step < 300 || Math.abs(t.tx[j] * t.ty[m] - t.ty[j] * t.tx[m]) > 0.5) continue;
        assert.ok(Math.hypot(t.xs[j] - t.xs[m], t.ys[j] - t.ys[m]) >= t.half * 2 + 20, `${def.name}: two stretches of road touch`);
      }
    }
    for (let k = 0; k < 12; k++) assert.ok(!offRoad(C.gridSlot(t, k)), `${def.name}: starting slot ${k + 1} is off the road`);
    assert.equal(t.dice.length, 6, `${def.name}: two rows of three dice`);
    for (const die of t.dice) assert.ok(!offRoad(die), `${def.name}: a die is off the road`);
  }
});

test('chalk circuit: a driven car counts three laps, and a car dropped across the track counts none', () => {
  const cup = C.createCup(['a'], [TRACKS[0]], seeded());
  const seen = drive(cup, 90, (c) => c.phase === 'result');
  assert.deepEqual(seen.filter((e) => e.e === 'lap').map((e) => e.lap), [2, 3]);
  assert.ok(cup.cars[0].done > 30 && cup.cars[0].done < 70, `three laps took ${cup.cars[0].done} s`);
  assert.equal(cup.cars[0].pts, 1);

  const cut = C.createCup(['a'], [TRACKS[0]], seeded());
  const car = cut.cars[0], t = cut.tracks[0], from = car.i;
  while (cut.phase !== 'race') C.stepCup(cut);
  const before = car.total, far = (car.i + (t.n >> 1)) % t.n;
  Object.assign(car, { x: t.xs[far], y: t.ys[far] }); // as if it had driven straight across the middle
  const events = [];
  for (let step = 0; step < 60 * 2.5; step++) { C.stepCup(cut); events.push(...cut.events.splice(0)); }
  assert.ok(car.total - before < 50, 'half a lap was counted for a short cut');
  assert.ok(events.some((e) => e.e === 'back'), 'the car was not put back');
  assert.ok(Math.abs(car.i - from) < 10 && Math.hypot(car.x - t.xs[car.i], car.y - t.ys[car.i]) < 30);
});

test('chalk circuit: a stick held half way turns the car less than full lock, and the brake slows it', () => {
  const after = (turn, brake) => {
    const cup = C.createCup(['a'], [TRACKS[0]], seeded()), car = cup.cars[0];
    while (cup.phase !== 'race') C.stepCup(cup);
    for (let step = 0; step < 60; step++) C.stepCup(cup); // a second straight ahead, to get up to speed
    const from = car.a;
    for (let step = 0; step < 30; step++) { Object.assign(car, { turn, brake }); C.stepCup(cup); }
    return { turned: car.a - from, speed: car.speed };
  };
  const full = after(1, false), half = after(0.5, false), left = after(-1, false), slow = after(0, true);
  assert.ok(full.turned > 1 && half.turned > 0.4 * full.turned && half.turned < 0.6 * full.turned, `full ${full.turned}, half ${half.turned}`);
  assert.ok(Math.abs(left.turned + full.turned) < 1e-9, 'left is not the mirror of right');
  assert.ok(half.speed > full.speed, 'a gentle turn should cost no speed');
  assert.ok(slow.speed < 0.5 * half.speed && slow.turned === 0);
});

test('chalk circuit: a car whose phone is away rolls to a stop, and drives on when it is back', () => {
  const cup = C.createCup(['a', 'b'], TRACKS, seeded());
  const a = cup.cars[0];
  drive(cup, 6, (c) => c.t > 2);
  assert.ok(a.speed > 100);
  drive(cup, 6, (c) => c.t > 5, () => { a.away = true; });
  assert.equal(a.speed, 0);
  a.away = false;
  drive(cup, 6, (c) => c.t > 7);
  assert.ok(a.speed > 100);
});

test('chalk circuit: the dice favour the cars at the back, and the leader never gets a Magnet', () => {
  const rolls = (back) => Array.from({ length: 1000 }, (_, i) => C.rollItem(back, () => i / 1000));
  const count = (list, item) => list.filter((x) => x === item).length;
  const first = rolls(0), last = rolls(1);
  assert.equal(count(first, 'magnet'), 0);
  assert.ok(count(first, 'marbles') > count(first, 'spring'));
  assert.ok(count(last, 'spring') > count(last, 'marbles') && count(last, 'magnet') > 300);
  for (const item of [...first, ...last]) assert.ok(C.ITEMS[item], item);
});

test('chalk circuit: marbles make a car skid unless it wears the Cork bumper, and only a held item can be used', () => {
  const cup = C.createCup(['a', 'b'], TRACKS, seeded());
  const [a, b] = cup.cars;
  assert.equal(C.useItem(cup, 'a'), false); // not racing yet
  while (cup.phase !== 'race') C.stepCup(cup);
  assert.equal(C.useItem(cup, 'a'), false); // nothing held
  a.item = 'marbles';
  assert.equal(C.useItem(cup, 'a'), true);
  assert.equal(a.item, null);
  assert.equal(cup.marbles.length, 3);
  Object.assign(b, { x: cup.marbles[0].x, y: cup.marbles[0].y });
  C.stepCup(cup);
  assert.ok(b.skid > 0);
  assert.equal(cup.marbles.length, 2);
  b.skid = 0;
  b.item = 'cork';
  assert.equal(C.useItem(cup, 'b'), true);
  Object.assign(b, { x: cup.marbles[0].x, y: cup.marbles[0].y });
  C.stepCup(cup);
  assert.equal(b.skid, 0);
  assert.ok(cup.marbles.length < 2, 'a corked car still clears the marbles it drives over');
  assert.equal(C.useItem(cup, 'nobody'), false);
});

test('chalk circuit: race points run from the number of cars down to 1, and equal cup totals tie', () => {
  assert.equal(C.racePoints(8, 1), 8);
  assert.equal(C.racePoints(8, 8), 1);
  const cup = C.createCup(['a', 'b', 'c'], TRACKS, seeded());
  cup.cars.forEach((car, i) => { car.pts = [7, 9, 7][i]; });
  assert.deepEqual(C.cupRanking(cup), [['b'], ['a', 'c']]);
});

test('chalk circuit: twelve cars race a whole cup, the leader starts each later race at the back, and it ends with a ranking', () => {
  const ids = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);
  const cup = C.createCup(ids, TRACKS, seeded(7));
  let grids = 0;
  const seen = drive(cup, 400, (c) => c.phase === 'over', (c) => {
    for (const car of c.cars) if (car.item && c.rnd() < 0.02) C.useItem(c, car.id);
    if (c.phase === 'grid' && c.race > 0 && c.clock === 0) { // a new grid: whoever leads the cup is furthest back
      grids++;
      const leader = [...c.cars].sort((x, y) => y.pts - x.pts)[0];
      assert.equal(leader.total, Math.min(...c.cars.map((car) => car.total)));
    }
  });
  const count = (e) => seen.filter((x) => x.e === e).length;
  assert.equal(cup.phase, 'over');
  assert.equal(grids, 2);
  assert.equal(count('raceEnd'), 3);
  assert.equal(count('finish'), 36, 'every car finishes every race');
  assert.ok(count('pick') > 0 && count('use') > 0 && count('bump') > 0);
  assert.equal(cup.cars.reduce((sum, car) => sum + car.pts, 0), 3 * (12 * 13) / 2);
  assert.deepEqual(C.cupRanking(cup).flat().sort(), [...ids].sort());
});

// ---------- Tic Tac Toe, Four in a Row, Snakes and Ladders ----------

test('tic tac toe: a line wins the round, the opener alternates, and three round wins end a best of five', () => {
  const m = TTT.newMatch(5);
  assert.equal(TTT.play(m, 1, 0), null, 'not your turn');
  for (const [who, i] of [[0, 0], [1, 3], [0, 1], [1, 4]]) assert.deepEqual(TTT.play(m, who, i), {});
  assert.equal(TTT.play(m, 0, 1), null, 'taken');
  assert.deepEqual(TTT.play(m, 0, 2), { line: [0, 1, 2] });
  assert.deepEqual(m.wins, [1, 0]);
  assert.equal(TTT.matchOver(m), false);
  TTT.nextRound(m);
  assert.equal(m.turn, 1, 'the other player opens round 2');
  for (const [who, i] of [[1, 0], [0, 1], [1, 2], [0, 4], [1, 3], [0, 5], [1, 7], [0, 6]]) assert.deepEqual(TTT.play(m, who, i), {});
  assert.deepEqual(TTT.play(m, 1, 8), { draw: true });
  m.wins = [3, 0];
  assert.equal(TTT.matchOver(m), true);
});

test('four in a row: pieces stack, a slanted four wins, and a full column is refused', () => {
  const s = FR.newGame();
  // Player 0 builds a slant from the bottom left: columns 0, 1, 2, 3 at heights 1, 2, 3, 4.
  for (const col of [0, 1, 1, 2, 2, 3, 2, 3, 3, 6]) assert.ok(FR.drop(s, s.turn, col), `column ${col}`);
  assert.equal(s.over, false);
  assert.deepEqual(FR.drop(s, 0, 3), { r: 2, c: 3 });
  assert.equal(s.winner, 0);
  assert.equal(s.line.length, 4);
  assert.equal(FR.drop(s, 1, 0), null, 'the game is over');
  const t = FR.newGame();
  for (let k = 0; k < 6; k++) FR.drop(t, t.turn, 4);
  assert.equal(FR.drop(t, t.turn, 4), null, 'full column');
  assert.equal(FR.height(t, 4), 6);
});

test('snakes and ladders: the board is sound, jumps apply, a six rolls again and passing the end wins', () => {
  const starts = [...SL.LADDERS, ...SL.SNAKES].map(([from]) => from), ends = [...SL.LADDERS, ...SL.SNAKES].map(([, to]) => to);
  assert.equal(new Set(starts).size, starts.length);
  assert.ok(starts.every((n) => n > 1 && n < SL.LAST && !ends.includes(n)), 'no chains, nothing on the first or last square');
  assert.ok(SL.LADDERS.every(([a, b]) => b > a) && SL.SNAKES.every(([a, b]) => b < a));
  assert.deepEqual([SL.spot(1), SL.spot(10), SL.spot(11), SL.spot(100)], [[0, 9], [9, 9], [9, 8], [0, 0]]);
  const s = SL.newGame(2);
  assert.deepEqual(SL.move(s, 2), { who: 0, from: 1, landed: 3, to: 22, jump: 'ladder', again: false });
  assert.equal(s.turn, 1);
  assert.equal(SL.move(s, 6).again, true);
  assert.equal(s.turn, 1, 'a six keeps the turn');
  s.at[1] = 97;
  assert.equal(SL.move(s, 5).to, 100);
  assert.equal(s.winner, 1);
});

// ---------- Reversi, Dots and Boxes, Memory Match ----------

test('reversi: a move must trap pieces, trapped pieces turn over, and random play ends with a full count', () => {
  const s = RV.newGame();
  assert.deepEqual(RV.moves(s.cells, 0).sort((a, b) => a - b), [19, 26, 37, 44]);
  assert.equal(RV.play(s, 0, 0), null, 'traps nothing');
  assert.equal(RV.play(s, 1, 19), null, 'not your turn');
  assert.deepEqual(RV.play(s, 0, 19), { flipped: [27], passed: false });
  assert.deepEqual(RV.count(s.cells), [4, 1]);
  const rnd = seeded(7);
  for (let guard = 0; !s.over && guard < 200; guard++) {
    const can = RV.moves(s.cells, s.turn);
    assert.ok(can.length, 'the player to move always has a move');
    RV.play(s, s.turn, can[Math.floor(rnd() * can.length)]);
  }
  assert.equal(s.over, true);
  assert.equal(RV.moves(s.cells, 0).length + RV.moves(s.cells, 1).length, 0);
});

test('dots and boxes: closing a box scores and keeps the turn, and one line can close two', () => {
  const s = DB.newGame(2, 2);
  assert.equal(s.left, 12);
  assert.deepEqual(DB.draw(s, 0, 'h', 0), { made: 0 }); // top of box 0,0
  assert.equal(DB.draw(s, 0, 'h', 2), null, 'not your turn');
  assert.equal(DB.draw(s, 1, 'h', 0), null, 'already drawn');
  DB.draw(s, 1, 'v', 0); // left of box 0,0
  DB.draw(s, 0, 'h', 2); // bottom of box 0,0
  DB.draw(s, 1, 'h', 1); // top of box 0,1
  DB.draw(s, 0, 'v', 2); // right of box 0,1
  DB.draw(s, 1, 'h', 3); // bottom of box 0,1
  assert.deepEqual(DB.draw(s, 0, 'v', 1), { made: 2 }, 'the line between them closes both');
  assert.deepEqual(s.score, [2, 0]);
  assert.equal(s.turn, 0, 'closing a box keeps the turn');
  const rnd = seeded(3);
  while (!s.over) {
    const free = [...s.h.map((o, i) => [o, 'h', i]), ...s.v.map((o, i) => [o, 'v', i])].filter(([o]) => o == null);
    const [, kind, i] = free[Math.floor(rnd() * free.length)];
    assert.ok(DB.draw(s, s.turn, kind, i));
  }
  assert.equal(s.score[0] + s.score[1], 4);
});

test('memory match: every face is there twice and no two pairs look alike; a pair keeps the turn', () => {
  const s = MM.newGame(3, 18, seeded(5));
  const tally = new Map();
  for (const card of s.cards) tally.set(card, (tally.get(card) ?? 0) + 1);
  assert.equal(tally.size, 18);
  assert.ok([...tally.values()].every((n) => n === 2));
  const [a, b] = [...tally.keys()].map((card) => s.cards.indexOf(card)); // the first place of two different faces
  const twin = s.cards.lastIndexOf(s.cards[a]);
  assert.deepEqual(MM.flip(s, 0, a), { second: false });
  assert.equal(MM.flip(s, 0, a), null, 'already face up');
  assert.deepEqual(MM.flip(s, 0, b), { second: true, match: false });
  assert.equal(MM.flip(s, 0, twin), null, 'two are up: wait for them to turn back');
  MM.turnBack(s);
  assert.equal(s.turn, 1);
  MM.flip(s, 1, a);
  assert.deepEqual(MM.flip(s, 1, twin), { second: true, match: true });
  assert.equal(s.turn, 1, 'a pair keeps the turn');
  assert.deepEqual(s.score, [0, 1, 0]);
});

// ---------- Checkers, Chess, Sea Battle ----------

test('checkers: a capture must be taken, a run of jumps goes on, and the far row makes a king', () => {
  const s = CK.newGame();
  assert.deepEqual(CK.count(s), [12, 12]);
  assert.equal(CK.moves(s).length, 4, 'four pieces of the front row can move');
  assert.equal(CK.move(s, 0, 40, 32), null, 'only on a slant');
  // An empty board with one piece of player 0 and two of player 1 lined up for a double jump.
  s.cells.fill(null);
  s.cells[56] = { who: 0, king: false }; // a1
  s.cells[49] = { who: 1, king: false }; // b2
  s.cells[35] = { who: 1, king: false }; // d4
  s.cells[14] = { who: 1, king: false }; // g7, far away
  assert.deepEqual(CK.moves(s), [[56, [{ to: 42, over: 49 }]]], 'the jump is the only move');
  assert.deepEqual(CK.move(s, 0, 56, 42), { captured: true, crowned: false, again: true });
  assert.equal(s.turn, 0, 'the same player jumps on');
  assert.deepEqual(CK.moves(s), [[42, [{ to: 28, over: 35 }]]]);
  assert.deepEqual(CK.move(s, 0, 42, 28), { captured: true, crowned: false, again: false });
  assert.equal(s.turn, 1);
  assert.deepEqual(CK.count(s), [1, 1]);
  // A piece one step from the far row is crowned there.
  s.cells.fill(null);
  s.cells[9] = { who: 0, king: false };
  s.cells[20] = { who: 1, king: false };
  s.turn = 0;
  assert.equal(CK.move(s, 0, 9, 0).crowned, true);
  assert.equal(s.cells[0].king, true);
  // Random play always ends: a winner, or a draw after too many quiet turns.
  const g = CK.newGame(), rnd = seeded(11);
  for (let guard = 0; !g.over && guard < 2000; guard++) {
    const all = CK.moves(g).flatMap(([from, m]) => m.map((x) => [from, x.to]));
    const [from, to] = all[Math.floor(rnd() * all.length)];
    assert.ok(CK.move(g, g.turn, from, to));
  }
  assert.equal(g.over, true);
});

// A chess position from the usual one-line notation (FEN), for the tests.
function chessFrom(fen) {
  const [rows, turn, castle, ep] = fen.split(' ');
  const s = CH.newGame();
  s.cells = rows.split('/').flatMap((row) => [...row].flatMap((ch) => (/\d/.test(ch) ? Array(Number(ch)).fill(null) : [(ch === ch.toUpperCase() ? 'w' : 'b') + ch.toLowerCase()])));
  s.turn = turn === 'w' ? 0 : 1;
  s.castle = { wk: castle.includes('K'), wq: castle.includes('Q'), bk: castle.includes('k'), bq: castle.includes('q') };
  s.ep = ep && ep !== '-' ? (8 - Number(ep[1])) * 8 + 'abcdefgh'.indexOf(ep[0]) : null;
  return s;
}
const sq = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
// The number of games of `depth` moves from a position: the standard check of a chess move generator.
function perft(s, depth) {
  if (!depth) return 1;
  let n = 0;
  for (const [from, list] of CH.legal(s)) for (const m of list) { const next = structuredClone(s); CH.move(next, next.turn, from, m.to); n += perft(next, depth - 1); }
  return n;
}

test('chess: the move generator counts the known numbers of games', () => {
  assert.equal(perft(CH.newGame(), 1), 20);
  assert.equal(perft(CH.newGame(), 2), 400);
  assert.equal(perft(CH.newGame(), 3), 8902);
  // A middle game rich in castling, pins and taking in passing.
  const busy = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -';
  assert.equal(perft(chessFrom(busy), 1), 48);
  assert.equal(perft(chessFrom(busy), 2), 2039);
  // An end game with checks and taking in passing.
  const ending = '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -';
  assert.equal(perft(chessFrom(ending), 1), 14);
  assert.equal(perft(chessFrom(ending), 2), 191);
  assert.equal(perft(chessFrom(ending), 3), 2812);
});

test('chess: mate, stalemate, castling, taking in passing, promotion and the clock', () => {
  const s = CH.newGame();
  assert.equal(CH.move(s, 0, sq('e2'), sq('e5')), null, 'a pawn cannot go three squares');
  assert.equal(CH.move(s, 1, sq('e7'), sq('e5')), null, 'not your turn');
  for (const [who, a, b] of [[0, 'f2', 'f3'], [1, 'e7', 'e5'], [0, 'g2', 'g4']]) assert.ok(CH.move(s, who, sq(a), sq(b)));
  assert.equal(CH.move(s, 1, sq('d8'), sq('h4')).check, true);
  assert.deepEqual(s.result, { winner: 1, why: 'mate' });

  const stuck = chessFrom('7k/5Q2/6K1/8/8/8/8/8 b - -');
  CH.settle(stuck);
  assert.deepEqual(stuck.result, { winner: null, why: 'stalemate' });

  const castle = chessFrom('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
  assert.equal(CH.move(castle, 0, sq('e1'), sq('g1')).castle, 'k');
  assert.equal(castle.cells[sq('f1')], 'wr');
  assert.equal(CH.move(castle, 1, sq('e8'), sq('c8')).castle, 'q');
  assert.equal(castle.cells[sq('d8')], 'br');

  const pass = chessFrom('4k3/8/8/8/4p3/8/3P4/4K3 w - -');
  CH.move(pass, 0, sq('d2'), sq('d4'));
  assert.equal(CH.move(pass, 1, sq('e4'), sq('d3')).captured, 'p');
  assert.equal(pass.cells[sq('d4')], null, 'the pawn that was passed is gone');

  const queen = chessFrom('8/P6k/8/8/8/8/8/K7 w - -');
  assert.equal(CH.move(queen, 0, sq('a7'), sq('a8')).promo, true);
  assert.equal(queen.cells[sq('a8')], 'wq');

  const late = chessFrom('4k3/8/8/8/8/8/8/R3K3 w - -');
  CH.flag(late, 0);
  assert.deepEqual(late.result, { winner: null, why: 'time' }, 'a lone king cannot win on time');
  const late2 = chessFrom('4k3/8/8/8/8/8/8/R3K3 w - -');
  CH.flag(late2, 1);
  assert.deepEqual(late2.result, { winner: 0, why: 'time' });
});

test('sea battle: fleets fit and never overlap, a hit shoots again, and sinking the last ship wins', () => {
  const rnd = seeded(9);
  for (let k = 0; k < 50; k++) {
    const squares = SB.layout(rnd).flat();
    assert.equal(squares.length, 11);
    assert.equal(new Set(squares).size, 11, 'no two ships share a square');
    assert.ok(squares.every((x) => x >= 0 && x < 64));
  }
  const s = SB.newGame(rnd);
  assert.equal(SB.fire(s, 0, 0), null, 'no shooting before both are ready');
  assert.equal(SB.reshuffle(s, 0, rnd), true);
  SB.setReady(s, 0);
  assert.equal(SB.reshuffle(s, 0, rnd), false, 'a ready fleet stays where it is');
  SB.setReady(s, 1);
  assert.equal(s.phase, 'play');
  const target = s.ships[1].flat(), water = [...Array(64).keys()].find((x) => !target.includes(x));
  assert.deepEqual(SB.fire(s, 0, target[0]), { hit: true, sunk: 0 });
  assert.equal(SB.fire(s, 0, target[0]), null, 'not the same square twice');
  assert.equal(s.turn, 0, 'a hit shoots again');
  assert.deepEqual(SB.fire(s, 0, water), { hit: false, sunk: 0 });
  assert.equal(s.turn, 1);
  assert.ok(!SB.sea(s, 1, false).includes('ship'), 'the other sea never shows a ship that is not hit');
  assert.equal(SB.sea(s, 1, true).filter((m) => m === 'ship').length, 10);
  SB.pass(s);
  let res;
  for (const x of target.slice(1)) res = SB.fire(s, 0, x);
  assert.equal(res.sunk, 2);
  assert.equal(s.over, true);
  assert.equal(s.winner, 0);
  assert.equal(SB.afloat(s, 1), 0);
});

// ---------- Last Card, Rummy, Teen Patti ----------

test('last card: the pack, matching, the special cards, and a whole game of random play', () => {
  assert.equal(LC.CARDS.length, 104);
  const find = (suit, rank, skip = 0) => LC.CARDS.map((c, id) => (c.suit === suit && c.rank === rank ? id : -1)).filter((id) => id >= 0)[skip];
  const s = LC.newGame(3, seeded(2));
  assert.ok(LC.CARDS[LC.top(s)].rank <= 9, 'the first card up is a plain number');
  assert.equal(s.hands.flat().length + s.stock.length + s.pile.length, 104);
  // A fixed position: three players, the top card is the 5 of circles.
  s.pile = [find(0, 5)];
  s.suit = 0;
  s.hands = [[find(0, LC.SKIP), find(1, 5, 1), find(2, 9), find(null, LC.WILD)], [find(0, 1), find(0, 2)], [find(0, LC.PLUS), find(3, 3), find(0, 7)]];
  s.stock = LC.CARDS.map((_, id) => id).filter((id) => !s.pile.includes(id) && !s.hands.flat().includes(id));
  assert.deepEqual(LC.playable(s, 0).sort((a, b) => a - b), [find(0, LC.SKIP), find(1, 5, 1), find(null, LC.WILD)].sort((a, b) => a - b), 'same suit, same number, or a Wild');
  assert.equal(LC.play(s, 0, find(2, 9)), null, 'no match');
  assert.equal(LC.play(s, 1, find(0, 1)), null, 'not your turn');
  assert.deepEqual(LC.play(s, 0, find(0, LC.SKIP)), { rank: LC.SKIP, left: 3, hit: 1 });
  assert.equal(s.turn, 2, 'the Skip jumps player 1');
  assert.deepEqual(LC.play(s, 2, find(0, LC.PLUS)), { rank: LC.PLUS, left: 2, hit: 0 });
  assert.equal(s.hands[0].length, 5, 'player 0 drew two');
  assert.equal(s.turn, 1, 'and missed the turn');
  assert.ok(LC.play(s, 1, find(0, 2)));
  assert.equal(LC.play(s, 2, find(3, 3)), null);
  assert.ok(LC.play(s, 2, find(0, 7)));
  assert.equal(LC.play(s, 0, find(null, LC.WILD)), null, 'a Wild must name a suit');
  assert.ok(LC.play(s, 0, find(null, LC.WILD), 3));
  assert.equal(s.suit, 3);
  // Random play to the end: nobody ever holds a card twice, and no card is lost.
  const g = LC.newGame(4, seeded(8)), rnd = seeded(9);
  for (let guard = 0; !g.over && guard < 5000; guard++) {
    const can = LC.playable(g, g.turn);
    if (can.length && rnd() < 0.9) assert.ok(LC.play(g, g.turn, can[0], Math.floor(rnd() * 4), rnd));
    else if (g.drew != null) LC.pass(g, g.turn);
    else assert.ok(LC.draw(g, g.turn, rnd));
    assert.equal(new Set([...g.hands.flat(), ...g.stock, ...g.pile]).size, 104);
  }
  assert.equal(g.over, true);
  assert.equal(g.hands[g.winner].length, 0);
});

test('rummy: sets, runs and jokers; the best grouping of a hand; going out', () => {
  const c = (name) => 'A23456789TJQK'.indexOf(name[0]) + 13 * 'shdc'.indexOf(name[1]); // "7h" is the seven of hearts
  const JOKER = 52;
  assert.equal(RM.isMeld([c('7s'), c('7h'), c('7d')]), true);
  assert.equal(RM.isMeld([c('7s'), c('7h'), c('7h')]), false, 'a set needs different suits');
  assert.equal(RM.isMeld([c('4h'), c('5h'), c('6h'), c('7h')]), true);
  assert.equal(RM.isMeld([c('4h'), c('5h'), c('7h')]), false, 'a gap');
  assert.equal(RM.isMeld([c('4h'), JOKER, c('6h')]), true, 'a joker fills the gap');
  assert.equal(RM.isMeld([c('Qs'), c('Ks'), c('As')]), true, 'the ace may be high');
  assert.equal(RM.isMeld([c('Ks'), c('As'), c('2s')]), false, 'but a run does not go round the corner');
  assert.equal(RM.isMeld([JOKER, 53, c('9c')]), false, 'two real cards at least');
  const best = RM.arrange([c('7s'), c('7h'), c('7d'), c('4c'), c('5c'), c('6c'), c('Kd')]);
  assert.equal(best.melds.length, 2);
  assert.deepEqual(best.loose, [c('Kd')]);
  assert.equal(best.points, 10);
  // The seven of spades can finish the run of spades or the set of sevens: only one way leaves nothing loose.
  assert.equal(RM.arrange([c('5s'), c('6s'), c('7s'), c('8s'), c('7h'), c('7d'), c('7c')]).loose.length, 0);

  const s = RM.newGame(2, seeded(4));
  assert.equal(s.hands[0].length, 7);
  assert.equal(RM.discard(s, 0, s.hands[0][0]), null, 'draw first');
  s.hands[0] = [c('7s'), c('7h'), c('7d'), c('4c'), c('5c'), c('6c'), c('Kd')];
  s.pile = [c('3c')];
  s.stock = s.stock.filter((x) => !s.hands[0].includes(x) && x !== c('3c'));
  assert.deepEqual(RM.draw(s, 0, true), { card: c('3c') });
  assert.equal(RM.discard(s, 0, c('3c')), null, 'the card from the pile cannot go straight back');
  assert.deepEqual(RM.outs(s, 0), [c('Kd')]);
  assert.deepEqual(RM.discard(s, 0, c('Kd')), { out: true });
  assert.equal(s.winner, 0);
});

test('teen patti: the order of the hands, the bets, a show, and chips that always add up', () => {
  const c = (name) => 'A23456789TJQK'.indexOf(name[0]) + 13 * 'shdc'.indexOf(name[1]);
  const hand = (text) => text.split(' ').map(c);
  const order = ['2s 5h 9d', 'As Kh 9d', '4s 4h Kd', 'As Ah 2d', '2h 7h 9h', '4s 5h 6d', 'As 2h 3d', 'Qs Kh Ad', '4h 5h 6h', 'Ah 2h 3h', 'Qh Kh Ah', '2s 2h 2d', 'As Ah Ad'].map(hand);
  order.slice(1).forEach((x, i) => assert.ok(TP.compare(x, order[i]) > 0, `hand ${i + 1} beats hand ${i}`));
  assert.equal(TP.compare(hand('4s 5h 6d'), hand('4d 5c 6s')), 0, 'suits never break a tie');

  const m = TP.newMatch(3, 2);
  TP.deal(m, seeded(1));
  const total = () => m.chips.reduce((a, b) => a + b, 0) + (m.round.winners ? 0 : m.round.pot);
  assert.equal(m.round.pot, 30);
  assert.equal(total(), 600);
  const first = m.round.turn;
  assert.equal(TP.act(m, (first + 1) % 3, 'call'), null, 'not your turn');
  assert.deepEqual(TP.act(m, first, 'call'), { paid: 10 }, 'a blind player pays the stake');
  const second = m.round.turn;
  assert.deepEqual(TP.act(m, second, 'see'), { paid: 0 });
  assert.equal(m.round.turn, second, 'looking is not a turn');
  assert.deepEqual(TP.act(m, second, 'call'), { paid: 20 }, 'a seen player pays double');
  const third = m.round.turn;
  assert.equal(TP.act(m, third, 'show'), null, 'no show with three players in');
  assert.deepEqual(TP.act(m, third, 'raise'), { paid: 20 });
  assert.equal(m.round.stake, 20);
  assert.ok(TP.act(m, first, 'pack'));
  m.round.cards[second] = hand('As Ah Ad');
  m.round.cards[third] = hand('2s 5h 9d');
  assert.deepEqual(TP.act(m, second, 'show'), { paid: 40 });
  assert.deepEqual(m.round.winners, [second]);
  assert.equal(total(), 600, 'no chip is made or lost');
  assert.equal(m.over, false);
  // A second hand of random play: it always ends, the match ends with it, and the chips still add up.
  TP.deal(m, seeded(2));
  const rnd = seeded(3);
  for (let guard = 0; !m.round.winners && guard < 500; guard++) assert.ok(TP.act(m, m.round.turn, ['call', 'call', 'raise', 'pack'][Math.floor(rnd() * 4)]) || TP.act(m, m.round.turn, 'call'));
  assert.ok(m.round.winners);
  assert.equal(m.over, true);
  assert.equal(total(), 600 + m.loans.reduce((a, b) => a + b, 0) * TP.LOAN);
});

// ---------- Tambola ----------

test('tambola: every ticket is a true ticket; marks need a called number; prizes go to the first right claim', () => {
  const rnd = seeded(6);
  for (let k = 0; k < 200; k++) {
    const t = TB.ticket(rnd);
    assert.equal(t.length, 27);
    for (const r of [0, 1, 2]) assert.equal(t.slice(r * 9, r * 9 + 9).filter(Boolean).length, 5, 'five numbers in a row');
    for (let c = 0; c < 9; c++) {
      const col = [0, 1, 2].map((r) => t[r * 9 + c]).filter(Boolean);
      assert.ok(col.length >= 1, 'no empty column');
      assert.ok(col.every((n) => n >= (c === 0 ? 1 : c * 10) && n <= (c === 8 ? 90 : c * 10 + 9)), 'numbers sit in their own column');
      assert.deepEqual(col, [...col].sort((a, b) => a - b), 'a column reads low to high');
    }
    assert.equal(new Set(t.filter(Boolean)).size, 15);
  }
  const s = TB.newGame(2, rnd), mine = s.tickets[0].filter(Boolean);
  assert.equal(TB.mark(s, 0, mine[0]), false, 'not called yet');
  const top = s.tickets[0].slice(0, 9).filter(Boolean), rest = mine.filter((n) => !top.includes(n));
  s.bag = [...top, ...rest, ...s.bag.filter((n) => !mine.includes(n))].reverse(); // the bag gives its last number first: player 0's top row, then the rest of that ticket
  for (const n of top) { assert.equal(TB.call(s), n); assert.equal(TB.mark(s, 0, n), true); }
  assert.equal(TB.mark(s, 0, top[0]), false, 'already marked');
  assert.deepEqual(TB.open(s, 0), ['five', 'top']);
  assert.equal(TB.claim(s, 1, 'top'), false, 'player 1 has not earned it');
  assert.equal(TB.claim(s, 0, 'top'), true);
  assert.equal(TB.claim(s, 0, 'top'), false, 'a prize is won once');
  for (const n of rest) { assert.equal(TB.call(s), n); assert.equal(TB.mark(s, 0, n), true); }
  assert.equal(TB.claim(s, 0, 'house'), true);
  assert.equal(s.over, true);
  assert.deepEqual(TB.scores(s), [7, 0]);
});

// ---------- Flap Race ----------

test('flap race: gaps stay on the screen and in reach, and only a touch is a crash', () => {
  const rnd = seeded(12);
  let prev = 0.5;
  for (let k = 0; k < 200; k++) {
    const gap = FL.gapOf(k, rnd, prev);
    assert.ok(gap.h >= 0.25 && gap.h <= 0.4);
    assert.ok(gap.y - gap.h / 2 >= 0.119 && gap.y + gap.h / 2 <= 0.881, 'the whole gap is on the screen');
    assert.ok(Math.abs(gap.y - prev) <= 0.3 + 1e-9, 'never further than a flyer can climb or drop between two towers');
    prev = gap.y;
  }
  const gap = { y: 0.5, h: 0.3 };
  assert.equal(FL.crashes(0.5, 0.5, 0.48, gap), false, 'through the middle of the gap');
  assert.equal(FL.crashes(0.5, 0.36, 0.48, gap), true, 'the top edge of the gap');
  assert.equal(FL.crashes(0.5, 0.2, 0.48, gap), true, 'inside the upper tower');
  assert.equal(FL.crashes(0.2, 0.2, 0.48, gap), false, 'well before the tower');
  assert.equal(FL.crashes(0.47, 0.2, 0.48, gap), true, 'flying into the face of the tower');
  assert.equal(FL.crashes(0.47, 0.5, 0.48, gap), false, 'level with the gap, just before it');
  assert.equal(FL.crashes(0.2, 0.98, 0.48, gap), true, 'the ground');
});

test('flap race: the course can be flown: a steady flyer gets through 40 towers', () => {
  for (const seed of [1, 2, 3]) {
    const rnd = seeded(seed), course = FL.newCourse(2, rnd), f = { x: 0.4, y: 0.5, vy: 0 }, dt = 1 / 60;
    let t = 0;
    while (course.made < 46) {
      FL.advance(course, t, dt, rnd);
      const next = course.towers.find((tower) => tower.x + FL.TOWER + FL.BODY > f.x); // the first tower not yet behind
      if (f.y > next.gap.y + next.gap.h * 0.2) f.vy = -FL.FLAP; // flap whenever it sinks into the lower part of the gap
      FL.fall(f, dt);
      assert.equal(FL.hits(course, f), false, `seed ${seed}: crashed ${t.toFixed(1)} s in`);
      t += dt;
    }
  }
});

// ---------- Snake Arena and Light Trails ----------

test('snakes: a fair start, walls and bodies kill, seeds grow, and careful snakes play a round to the end', () => {
  const rnd = seeded(21);
  for (let n = 2; n <= 10; n++) for (let k = 0; k < 30; k++) {
    const s = SN.newRound(n, 40, 22, { food: n }, rnd);
    const cells = s.snakes.flatMap((snake) => snake.cells), all = [...cells, ...s.food].map(([x, y]) => `${x},${y}`);
    assert.equal(new Set(all).size, all.length, `${n} snakes: nothing starts on top of anything`);
    assert.ok(cells.every(([x, y]) => x >= 0 && y >= 0 && x < 40 && y < 22));
    assert.deepEqual(SN.tick(s, rnd).died, [], 'nobody dies on the first move');
  }
  // one snake alone: it eats, grows by two, and dies on the wall
  const s = SN.newRound(1, 12, 6, {}, () => 0), snake = s.snakes[0], [hx, hy] = [8, 3];
  Object.assign(snake, { cells: [[8, 3], [9, 3], [10, 3]], dir: 3, turns: [] }); // heading left
  s.food = [[hx - 1, hy]];
  assert.deepEqual(SN.tick(s, () => 0.99).ate, [0]);
  SN.tick(s); SN.tick(s);
  assert.equal(snake.cells.length, 5);
  assert.equal(SN.steer(s, 0, 1), false, 'a snake cannot turn back on itself');
  assert.equal(SN.steer(s, 0, 3), false, 'the way it already goes is not a turn');
  assert.equal(SN.steer(s, 0, 7), false);
  // two quick turns wait in line, one for each tick: up, then right (back along the next row)
  const q = SN.newRound(1, 12, 6, {}, () => 0), quick = q.snakes[0];
  Object.assign(quick, { cells: [[6, 3], [7, 3], [8, 3]], dir: 3, turns: [] });
  assert.equal(SN.steer(q, 0, 0), true);
  assert.equal(SN.steer(q, 0, 1), true);
  SN.tick(q);
  assert.deepEqual(quick.cells[0], [6, 2], 'the first turn');
  SN.tick(q);
  assert.deepEqual(quick.cells[0], [7, 2], 'the second turn, not lost');
  assert.equal(quick.alive, true);
  for (let k = 0; k < 12 && snake.alive; k++) SN.tick(s);
  assert.equal(snake.alive, false, 'the wall');
  assert.deepEqual(snake.cells, [], 'a dead snake leaves the sheet');
  // head to head: both die. In trails mode the lines stay.
  const t = SN.newRound(2, 9, 5, { trails: true }, () => 0);
  t.snakes[0].cells = [[3, 2]]; t.snakes[0].dir = 1;
  t.snakes[1].cells = [[5, 2]]; t.snakes[1].dir = 3;
  assert.deepEqual(SN.tick(t).died, [0, 1]);
  assert.equal(t.snakes[0].cells.length, 1);
  // bots that look one square ahead: the round ends, and no two living snakes ever share a square
  for (const trails of [false, true]) {
    const g = SN.newRound(6, 40, 22, { trails, food: 6 }, rnd);
    let ticks = 0;
    while (g.snakes.filter((x) => x.alive).length > 1 && ticks < 5000) {
      const taken = new Set(g.snakes.flatMap((x) => x.cells).map(([x, y]) => `${x},${y}`));
      g.snakes.forEach((x, who) => {
        if (!x.alive) return;
        const free = [0, 1, 2, 3].filter((d) => (d + 2) % 4 !== x.dir).filter((d) => {
          const nx = x.cells[0][0] + SN.DIRS[d][0], ny = x.cells[0][1] + SN.DIRS[d][1];
          return nx >= 0 && ny >= 0 && nx < 40 && ny < 22 && !taken.has(`${nx},${ny}`);
        });
        if (free.length && (!free.includes(x.dir) || rnd() < 0.1)) SN.steer(g, who, free[Math.floor(rnd() * free.length)]);
      });
      SN.tick(g, rnd);
      ticks++;
      const live = g.snakes.filter((x) => x.alive).flatMap((x) => x.cells).map(([x, y]) => `${x},${y}`);
      assert.equal(new Set(live).size, live.length, 'living snakes never overlap');
    }
    assert.ok(ticks < 5000, `the ${trails ? 'trails' : 'snake'} round ends`);
  }
});

// ---------- Air Hockey ----------

test('air hockey: the puck bounces off the boards, goes in through the goal mouth only, and a mallet sends it away', () => {
  const s = AH.newGame([0, 1]);
  assert.deepEqual(s.mallets.map((m) => m.side), [0, 1]);
  Object.assign(s.puck, { x: 1, y: 0.2, vx: 0, vy: -1 });
  for (let k = 0; k < 30; k++) AH.step(s, 1 / 60);
  assert.ok(s.puck.vy > 0 && s.puck.y > AH.PUCK - 1e-9, 'it comes back off the top board');
  Object.assign(s.puck, { x: 0.3, y: 0.1, vx: -2, vy: 0 }); // at the end board, beside the goal
  for (let k = 0; k < 30; k++) assert.equal(AH.step(s, 1 / 60).goal, null);
  assert.ok(s.puck.vx > 0, 'the end board beside the goal sends it back');
  Object.assign(s.puck, { x: 0.3, y: 0.5, vx: -2, vy: 0 }); // straight at the left goal: the mallet is moved out of the way
  Object.assign(s.mallets[0], { x: 0.5, y: 0.1, tx: 0.5, ty: 0.1 });
  let goal = null;
  for (let k = 0; k < 40 && goal == null; k++) goal = AH.step(s, 1 / 60).goal;
  assert.equal(goal, 1, 'the right side scores in the left goal');
  assert.deepEqual(s.score, [0, 1]);
  assert.ok(s.puck.x < 1 && s.puck.vx === 0, 'the side that let it in serves');
  // a mallet pushed through a resting puck sends it forward
  Object.assign(s.puck, { x: 0.6, y: 0.5, vx: 0, vy: 0 });
  Object.assign(s.mallets[0], { x: 0.4, y: 0.5 });
  AH.aim(s, 0, 1, 0.5);
  for (let k = 0; k < 6; k++) AH.step(s, 1 / 60); // not longer: the other mallet would send it back
  assert.ok(s.puck.vx > 0.5 && s.puck.x > 0.6);
  assert.ok(s.mallets[0].x <= 1, 'a mallet stays in its own half');
  // two wild mallets for a minute: the puck stays on the table and never runs away
  const rnd = seeded(4), g = AH.newGame([0, 1, 0, 1]);
  for (let k = 0; k < 3600; k++) {
    if (k % 10 === 0) g.mallets.forEach((m, who) => AH.aim(g, who, rnd(), rnd()));
    AH.step(g, 1 / 60);
    const p = g.puck;
    assert.ok(Math.hypot(p.vx, p.vy) <= AH.MAX_SPEED + 1e-9 && p.y >= 0 && p.y <= 1 && p.x > -0.2 && p.x < 2.2, `step ${k}`);
  }
  assert.equal(AH.aim(g, 0, 'x', 3), false);
});

// ---------- Tank Battle ----------

test('tank battle: every square of a maze can be reached, walls stop tanks, shots bounce once and one hit is enough', () => {
  const rnd = seeded(8);
  for (let k = 0; k < 40; k++) {
    const m = TK.newMaze(11, 6, rnd), seen = new Set(['0,0']), todo = [[0, 0]];
    while (todo.length) {
      const [c, r] = todo.pop();
      for (const [nc, nr, open] of [[c + 1, r, c < 10 && !m.right[r][c]], [c - 1, r, c > 0 && !m.right[r][c - 1]], [c, r + 1, r < 5 && !m.down[r][c]], [c, r - 1, r > 0 && !m.down[r - 1][c]]]) {
        if (open && !seen.has(`${nc},${nr}`)) { seen.add(`${nc},${nr}`); todo.push([nc, nr]); }
      }
    }
    assert.equal(seen.size, 66, 'no square is walled off');
  }
  for (let n = 2; n <= 8; n++) {
    const s = TK.newRound(n, 9, 5, rnd);
    assert.equal(new Set(s.tanks.map((t) => `${t.x},${t.y}`)).size, n, 'every tank has its own square');
    assert.ok(s.tanks.every((t) => !TK.touches(s.maze, t.x, t.y, TK.TANK)));
  }
  const s = TK.newRound(2, 9, 5, rnd), [a, b] = s.tanks;
  s.maze.rects.length = 4; // only the four outer walls: an empty hall
  Object.assign(a, { x: 1, y: 2.5 }); Object.assign(b, { x: 7, y: 0.5 });
  TK.drive(s, 0, -1, 0);
  for (let k = 0; k < 120; k++) TK.step(s, 1 / 60);
  assert.ok(a.x >= TK.TANK + TK.WALL / 2 - 1e-9 && a.x < 0.4, 'the outer wall stops a tank');
  TK.drive(s, 0, 0, 0);
  assert.equal(TK.fire(s, 0), true, 'it fires the way it last drove: at the wall beside it');
  assert.equal(TK.fire(s, 0), false, 'not twice in the same moment');
  let died = [];
  for (let k = 0; k < 60 && !died.length; k++) died = TK.step(s, 1 / 60).died;
  assert.deepEqual(died, [], 'point blank at a wall: the shot is still safe when it comes back through its own tank');
  Object.assign(a, { x: 1, y: 0.5, a: 0 }); s.shots = []; s.t += 1; // now across the hall at the other tank
  assert.equal(TK.fire(s, 0), true);
  for (let k = 0; k < 200 && !died.length; k++) died = TK.step(s, 1 / 60).died;
  assert.deepEqual(died, [1]);
  Object.assign(a, { x: 4.5, y: 2.5, a: Math.PI / 2 }); s.shots = []; s.t += 1; // straight down: it bounces off the bottom wall and comes back
  TK.fire(s, 0);
  died = [];
  let bounces = 0;
  for (let k = 0; k < 200 && s.shots.length; k++) { const out = TK.step(s, 1 / 60); died.push(...out.died); bounces += out.bounced ? 1 : 0; }
  assert.deepEqual(died, [], 'friendly fire is off: your own shot passes through you');
  assert.equal(bounces, 2, 'one bounce, and the shot is gone at the second wall');
  assert.ok(s.t - a.firedAt < 2, 'long before its five seconds are up');
  s.friendly = true; s.t += 1; // the host turned friendly fire on
  TK.fire(s, 0);
  for (let k = 0; k < 200 && !died.length; k++) died = TK.step(s, 1 / 60).died;
  assert.deepEqual(died, [0], 'now your own shot can take you out');
  assert.equal(TK.drive(s, 0, 'x', 0), false);
});

test('tank battle: a corner is one bounce, and the gun holds four shots and fills again after a rest', () => {
  const s = TK.newRound(2, 9, 5, seeded(8)), [a, b] = s.tanks;
  s.maze.rects.length = 4; // an empty hall
  Object.assign(a, { x: 1, y: 1, a: -Math.PI * 3 / 4 }); Object.assign(b, { x: 8, y: 4 }); // aimed into the top left corner
  assert.equal(TK.fire(s, 0), true);
  let met = 0;
  for (let k = 0; k < 30; k++) met += TK.step(s, 1 / 60).bounced ? 1 : 0;
  assert.equal(met, 1, 'it met both walls of the corner in one step');
  assert.equal(s.shots.length, 1, 'and is still flying: that was its one bounce');
  assert.ok(s.shots[0].vx > 0 && s.shots[0].vy > 0, 'back the way it came');
  assert.equal(a.ammo, TK.MAG - 1);
  let fired = 1;
  for (let k = 0; k < 120; k++) { fired += TK.fire(s, 0) ? 1 : 0; TK.step(s, 1 / 60); } // the button held down for two seconds
  assert.equal(fired, TK.MAG, 'four shots and the gun is empty');
  assert.equal(TK.fire(s, 0), false);
  const loaded = [];
  for (let k = 0; k < 100; k++) loaded.push(...TK.step(s, 1 / 60).loaded);
  assert.deepEqual(loaded, [0], 'a second and a half without a shot fills it, and the TV is told once');
  assert.equal(a.ammo, TK.MAG);
  assert.equal(TK.fire(s, 0), true);
  for (let k = 0; k < 100; k++) TK.step(s, 1 / 60);
  assert.equal(a.ammo, TK.MAG, 'a gun that is not empty fills after the same rest');
});

// ---------- Bomb Maze ----------

test('bomb maze: free corners, walking square by square, blasts that stop at pillars and crates, chains and finds', () => {
  const rnd = seeded(15);
  for (let k = 0; k < 40; k++) {
    const n = 2 + (k % 7), s = BM.newRound(n, rnd), cell = (x, y) => (x < 0 || y < 0 || x >= s.cols || y >= s.rows ? BM.PILLAR : s.cells[y * s.cols + x]);
    assert.deepEqual([s.cols, s.rows], n > 4 ? BM.BIG : [BM.COLS, BM.ROWS], 'five players and more get the big grid');
    assert.equal(new Set(s.players.map((p) => `${p.x},${p.y}`)).size, n, 'a start each');
    for (const p of s.players) {
      assert.ok(p.x === 0 || p.y === 0 || p.x === s.cols - 1 || p.y === s.rows - 1, 'everyone starts at the edge');
      assert.equal(cell(p.x, p.y), BM.FREE);
      const beside = BM.DIRS.map(([dx, dy]) => [p.x + dx, p.y + dy]).filter(([x, y]) => cell(x, y) === BM.FREE);
      // Room to hide from your first bomb: two free squares beside the start that are not in one line with it,
      // so a bomb on the first is out of sight from the second.
      assert.ok(beside.some(([x]) => x !== p.x) && beside.some(([, y]) => y !== p.y), `${n} players: ${p.x},${p.y} has a way round a corner`);
    }
    assert.ok([...s.hidden.keys()].every((i) => s.cells[i] === BM.CRATE), 'finds lie under crates');
  }
  const s = BM.newRound(2, () => 0.99); // no crates at all
  const [a, b] = s.players, tile = (x, y) => y * BM.COLS + x;
  BM.walk(s, 0, 1);
  for (let k = 0; k < 60; k++) BM.step(s, 1 / 60);
  assert.ok(a.px > 4 && a.py === 0, 'a second of walking right');
  BM.walk(s, 0, -1);
  for (let k = 0; k < 30; k++) BM.step(s, 1 / 60);
  assert.ok(Number.isInteger(a.px) && a.x === a.px, 'it stops in the middle of a square');
  BM.walk(s, 0, 2);
  Object.assign(a, { x: 1, y: 0, px: 1, py: 0, to: null }); // above a pillar
  BM.step(s, 1 / 60);
  assert.equal(a.py, 0, 'a pillar is in the way');
  BM.walk(s, 0, -1);
  // a bomb at (2, 0): the blast runs along the top row and down the free column, not through the pillars
  Object.assign(a, { x: 2, y: 0, px: 2, py: 0 });
  s.cells[tile(4, 0)] = BM.CRATE; s.hidden.set(tile(4, 0), 'far');
  assert.equal(BM.drop(s, 0), true);
  assert.equal(BM.drop(s, 0), false, 'one bomb at a time until you find more');
  assert.deepEqual(BM.reach(s, s.bombs[0]).sort((x, y) => x - y), [tile(0, 0), tile(1, 0), tile(2, 0), tile(3, 0), tile(4, 0), tile(2, 1), tile(2, 2)].sort((x, y) => x - y));
  Object.assign(a, { x: 6, y: 0, px: 6, py: 0 }); // out of reach
  Object.assign(b, { x: 2, y: 2, px: 2, py: 2 }); // in the blast
  s.bombs.push({ x: 2, y: 2, owner: 1, range: 2, fuse: 9 }); // a second bomb in the blast goes off with the first
  let died = [], booms = 0;
  for (let k = 0; k < 150; k++) { const out = BM.step(s, 1 / 60); died.push(...out.died); booms += out.boom ? 1 : 0; }
  assert.deepEqual(died, [1]);
  assert.equal(booms, 1, 'both bombs in one go');
  assert.equal(s.bombs.length, 0);
  assert.equal(s.cells[tile(4, 0)], BM.FREE, 'the crate is gone');
  assert.equal(s.finds.get(tile(4, 0)), 'far', 'and what it hid lies there');
  BM.walk(s, 0, 3);
  for (let k = 0; k < 40; k++) BM.step(s, 1 / 60);
  assert.equal(a.range, 3, 'walking over a find takes it');
  assert.equal(BM.walk(s, 0, 9), false);
  // a flick: walk and stand before the next step still moves one square, and only one
  BM.walk(s, 0, -1);
  Object.assign(a, { x: 2, y: 0, px: 2, py: 0, to: null });
  BM.walk(s, 0, 1); BM.walk(s, 0, -1);
  for (let k = 0; k < 40; k++) BM.step(s, 1 / 60);
  assert.equal(a.px, 3, 'one square for one flick');
  // between two squares a player turns back at once, and does not walk on to the next square first
  BM.walk(s, 0, 1);
  for (let k = 0; k < 6; k++) BM.step(s, 1 / 60);
  assert.ok(a.px > 3.3 && a.px < 3.6, 'on the way from 3 to 4');
  BM.walk(s, 0, 3);
  BM.step(s, 1 / 60);
  assert.ok(a.px < 3.45, 'the very next step goes back');
  for (let k = 0; k < 6; k++) BM.step(s, 1 / 60);
  assert.ok(a.px < 3, 'and on past the square it came from, while the thumb is down');
  BM.walk(s, 0, -1);
  for (let k = 0; k < 30; k++) BM.step(s, 1 / 60);
  Object.assign(a, { x: 6, y: 0, px: 6, py: 0, to: null });
  BM.walk(s, 0, 1);
  for (let k = 0; k < 4; k++) BM.step(s, 1 / 60);
  assert.equal(BM.drop(s, 0), true, 'a bomb on the square just left');
  BM.walk(s, 0, 3);
  for (let k = 0; k < 20; k++) BM.step(s, 1 / 60);
  assert.equal(a.px, 7, 'no way back onto the bomb: on to the next square, where the bomb is in the way');
});

// ---------- Carrom ----------

test('carrom: the set-up, a pocketed coin, a foul, the queen and its cover, and every shot comes to rest', () => {
  const roll = (s) => { let done = null; for (let k = 0; k < 2000 && !done; k++) done = CR.step(s, 1 / 60).done; assert.ok(done, 'the shot ends'); return done; };
  const only = (s, ...coins) => { s.coins.forEach((c) => { c.in = true; }); coins.forEach(([kind, x, y]) => Object.assign(s.coins.find((c) => c.kind === kind && c.in), { in: false, x, y })); };
  const fresh = CR.newGame(4);
  assert.deepEqual(['w', 'b', 'q'].map((k) => fresh.coins.filter((c) => c.kind === k).length), [9, 9, 1]);
  for (const a of fresh.coins) for (const b of fresh.coins) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= CR.COIN * 2, 'no two coins overlap');
  assert.deepEqual(fresh.left, [10, 10, 10, 10]);
  // a hard shot into the pack: everything stops, and everything is still on the board or in a pocket
  assert.equal(CR.shoot(fresh, 1, 0, -1), false, 'not your turn');
  assert.equal(CR.shoot(fresh, 0, 0, -0.05), false, 'too soft to be a shot');
  assert.equal(CR.place(fresh, 0, 0.3), true);
  assert.equal(CR.shoot(fresh, 0, 0.25, -1), true);
  assert.equal(CR.place(fresh, 0, 0.5), false, 'not while the coins roll');
  roll(fresh);
  for (const c of fresh.coins) assert.ok(c.in || (c.x >= c.r - 1e-9 && c.x <= 1 - c.r + 1e-9 && c.y >= c.r - 1e-9 && c.y <= 1 - c.r + 1e-9));
  // one black coin on the line to a corner: it drops, 1 point, the same player shoots again
  let s = CR.newGame(2);
  only(s, ['b', 0.2, 0.2], ['w', 0.7, 0.3]);
  Object.assign(s.striker, { x: 0.6, y: 0.6 });
  assert.equal(CR.shoot(s, 0, -0.3, -0.3), true);
  let done = roll(s);
  assert.deepEqual([done.got, done.foul, done.points, done.again], [['b'], false, 1, true]);
  assert.deepEqual([s.pts, s.turn, s.phase], [[1, 0], 0, 'aim']);
  // the striker in a pocket: a foul, a point off, and the turn passes
  Object.assign(s.striker, { x: 0.2, y: 0.2 });
  CR.shoot(s, 0, -0.5, -0.5);
  done = roll(s);
  assert.deepEqual([done.foul, done.points, s.pts, s.turn], [true, -1, [0, 0], 1]);
  assert.deepEqual(s.left, [19, 20], 'that turn is used up');
  // the queen alone: it is due, the player shoots again; a miss sends it back to the middle
  s = CR.newGame(2);
  only(s, ['q', 0.2, 0.2], ['w', 0.7, 0.3]);
  Object.assign(s.striker, { x: 0.6, y: 0.6 });
  CR.shoot(s, 0, -0.3, -0.3);
  done = roll(s);
  assert.deepEqual([done.got, done.queen, done.points, done.again, s.queenDue], [['q'], 'due', 0, true, 0]);
  CR.shoot(s, 0, 0, 0.2); // into the near wall: nothing drops
  done = roll(s);
  const queen = s.coins.find((c) => c.kind === 'q');
  assert.deepEqual([done.queen, s.pts, s.turn, queen.in], ['back', [0, 0], 1, false]);
  assert.ok(Math.hypot(queen.x - 0.5, queen.y - 0.5) < 0.01, 'back on the middle spot');
  // the queen, then a coin with the next shot: covered, 5 + 2
  s = CR.newGame(2);
  only(s, ['q', 0.2, 0.2], ['w', 0.8, 0.2]);
  Object.assign(s.striker, { x: 0.6, y: 0.6 });
  CR.shoot(s, 0, -0.3, -0.3);
  roll(s);
  Object.assign(s.striker, { x: 0.4, y: 0.6 });
  CR.shoot(s, 0, 0.3, -0.3);
  done = roll(s);
  assert.deepEqual([done.got, done.queen, done.points, done.over, s.pts], [['w'], 'covered', 7, true, [7, 0]]);
  assert.equal(s.phase, 'over', 'the board is empty');
  // turns run out
  s = CR.newGame(2, 1);
  assert.equal(CR.pass(s), true);
  assert.equal(s.turn, 1);
  CR.pass(s);
  assert.equal(s.phase, 'over');
});

// ---------- City Deeds ----------

test('city deeds: the board, buying, rent, groups, houses, forced sales, going out and the last round', () => {
  const cities = CD.SPACES.filter((sp) => sp.kind === 'city');
  assert.equal(CD.SPACES.length, 28);
  assert.equal(cities.length, 18);
  for (let g = 0; g < 6; g++) assert.equal(cities.filter((c) => c.group === g).length, 3);
  assert.deepEqual(cities.map((c) => c.price), [...cities.map((c) => c.price)].sort((a, b) => a - b), 'dearer as you go round');
  assert.equal(new Set(CD.SPACES.filter((sp) => sp.price).map((sp) => sp.name)).size, 20);
  const dice = (a, b) => { const seq = [(a - 1) / 6 + 0.01, (b - 1) / 6 + 0.01]; return () => seq.shift(); };
  const s = CD.newGame(3, seeded(2));
  assert.equal(CD.roll(s, 1, dice(1, 1)), null, 'not your turn');
  let ev = CD.roll(s, 0, dice(1, 1)); // Mangaluru
  assert.deepEqual([ev.to, ev.offer, s.need], [2, 'buy', 'buy']);
  assert.equal(CD.roll(s, 0, dice(1, 1)), null, 'answer first');
  CD.answer(s, 0, true);
  assert.deepEqual([s.owner[2], s.money[0], s.turn, s.need], [0, 1440, 1, 'roll']);
  ev = CD.roll(s, 1, dice(1, 1)); // the visitor pays a fifth of the price
  assert.deepEqual([ev.bill.paid, ev.bill.to, s.money[1], s.money[0], s.turn], [12, 0, 1488, 1452, 2]);
  s.owner[1] = s.owner[4] = 0; // the whole Coast group: the rent doubles
  assert.equal(CD.rentOf(s, 2), 24);
  s.level[2] = 1;
  assert.equal(CD.rentOf(s, 2), 36, 'a house: three base rents');
  s.level[2] = 0;
  s.at[0] = 0; s.turn = 0;
  ev = CD.roll(s, 0, dice(1, 1)); // on your own city: you may build
  assert.equal(ev.offer, 'build');
  CD.answer(s, 0, true);
  assert.deepEqual([s.level[2], s.money[0]], [1, 1452 - 30]);
  assert.equal(CD.worth(s, 0), 1422 + 60 + 60 + 80 + 30);
  // fees, the festival and passing Start
  s.at[1] = 9; s.turn = 1;
  ev = CD.roll(s, 1, dice(1, 1)); // Road tax, 100
  assert.deepEqual([ev.bill.paid, ev.bill.to, s.money[1]], [100, null, 1388]);
  s.at[2] = 26; s.turn = 2;
  ev = CD.roll(s, 2, dice(2, 2)); // past Start to Mangaluru: +200, then rent 36
  assert.deepEqual([ev.passed, ev.to, s.money[2]], [true, 2, 1500 + 200 - 36]);
  // short of money: deeds go back to the bank at half price, cheapest first
  s.owner[26] = s.owner[27] = 0; s.level[27] = 3; // Delhi and Mumbai with three houses: rent 600
  s.owner[6] = s.owner[20] = 1; s.money[1] = 500; s.at[1] = 25; s.turn = 1;
  ev = CD.roll(s, 1, dice(1, 1));
  assert.deepEqual([ev.bill.amount, ev.bill.sold, ev.bill.paid, ev.bill.bust], [600, [6, 20], 600, false]);
  assert.deepEqual([s.owner[6], s.owner[20], s.money[1]], [null, null, 500 + 50 + 110 - 600]);
  s.at[1] = 25; s.turn = 1; s.money[1] = 10; // nothing left to sell: out
  ev = CD.roll(s, 1, dice(1, 1));
  assert.deepEqual([ev.bill.paid, ev.bill.bust, s.out[1], s.money[1], s.gone], [10, true, true, 0, [1]]);
  assert.equal(s.turn, 2, 'the turn goes on past a player who is out');
  // time is up: the round is finished, then the game is over
  CD.cap(s);
  s.at[2] = 7;
  CD.roll(s, 2, dice(1, 1)); // the Tea stall: nothing happens, and player 2 is the last in the order
  assert.equal(s.need, 'over');
  assert.deepEqual(CD.ranking(s).at(-1), [1], 'who went out comes last');
  assert.equal(CD.pass(s), false);
  // whole games of random players: never negative money, never a deed of a player who is out, and it ends
  const rnd = seeded(31);
  for (let k = 0; k < 20; k++) {
    const g = CD.newGame(2 + (k % 5), rnd);
    for (let turns = 0; g.need !== 'over' && turns < 4000; turns++) {
      if (turns === 300) CD.cap(g);
      if (g.need === 'roll') CD.roll(g, g.turn, rnd); else CD.answer(g, g.turn, rnd() < 0.8);
      assert.ok(g.money.every((m) => m >= 0));
      assert.ok(g.owner.every((o) => o == null || !g.out[o]));
    }
    assert.equal(g.need, 'over');
    assert.equal(CD.ranking(g).flat().length, g.money.length);
  }
});
