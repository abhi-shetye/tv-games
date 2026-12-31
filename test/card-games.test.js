// Rule tests for the trick kit (kit/tricks.js) and the card games built on it. Run them with node --test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suitOf } from '../kit/rules.js';
import * as T from '../kit/tricks.js';
import * as CB from '../games/call-break/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const c = (name) => 'A23456789TJQK'.indexOf(name[0]) + 13 * 'shdc'.indexOf(name[1]); // "7h" is the seven of hearts
const cards = (text) => text.split(' ').map(c);
const sum = (list) => list.reduce((a, b) => a + b, 0);
const BAD = [undefined, null, '19', 19.5, -1, 52, NaN, {}, [3]];

// ---------- the trick kit ----------

test('tricks: the Ace is high, and a short pack leaves out the lowest cards, spades last', () => {
  assert.ok(T.power(c('As')) > T.power(c('Ks')) && T.power(c('2s')) === 0);
  assert.equal(T.pack(52).length, 52);
  const out = (count) => Array.from({ length: 52 }, (_, i) => i).filter((card) => !T.pack(count).includes(card)).sort((a, b) => a - b);
  assert.deepEqual(out(51), [c('2c')]);
  assert.deepEqual(out(48), cards('2s 2h 2d 2c').sort((a, b) => a - b));
  for (const [players, size] of [[3, 13], [4, 13], [5, 10], [6, 8]]) {
    const hands = T.dealHands(players, size, seeded(players));
    assert.deepEqual(hands.map((hand) => hand.length), Array(players).fill(size));
    assert.equal(new Set(hands.flat()).size, players * size, 'no card twice');
  }
});

test('tricks: follow suit if you can, the highest trump takes the trick, and its winner leads', () => {
  const s = T.newHand([cards('Kh 2s 9d'), cards('Ah 3c 4c'), cards('5d 3s 7c')], 0, 0);
  assert.deepEqual(T.legal(s, 1), [], 'not your turn');
  assert.equal(T.play(s, 1, c('Ah')), null);
  for (const bad of BAD) assert.equal(T.play(s, 0, bad), null, `a card of ${JSON.stringify(bad)}`);
  assert.equal(T.play(s, '0', c('Kh')), null, 'a player who is not a number');
  assert.deepEqual(T.play(s, 0, c('Kh')), { done: false });
  assert.deepEqual(T.legal(s, 1), [c('Ah')], 'a heart was led and they hold one');
  assert.equal(T.play(s, 1, c('3c')), null);
  assert.deepEqual(T.play(s, 1, c('Ah')), { done: false });
  assert.deepEqual(T.legal(s, 2).sort(), cards('5d 3s 7c').sort(), 'no heart: any card');
  assert.deepEqual(T.play(s, 2, c('3s')), { done: true, winner: 2 }, 'the small trump beats the Ace');
  assert.deepEqual([s.won, s.turn, s.trick, s.last.winner], [[0, 0, 1], 2, [], 2]);
  assert.deepEqual(s.took[2], cards('Kh Ah 3s'));
  // With no trump in it, the highest card of the suit that was led wins; a card of another suit never does.
  assert.equal(T.winnerOf([[2, c('5d')], [0, c('9d')], [1, c('Ac')]], 0), 0);
  assert.equal(T.winnerOf([[2, c('5d')], [0, c('9d')], [1, c('Ac')]], null), 0);
  assert.equal(T.winnerOf([[0, c('2s')], [1, c('As')], [2, c('Ks')]], 0), 1);
  // The card played for a player who has wandered off is their lowest card that is allowed.
  assert.equal(T.auto(s), c('5d'));
  T.play(s, 2, c('7c'));
  assert.equal(T.auto(s), c('2s'), 'player 0 has no club, so any card: the lowest');
  T.play(s, 0, c('2s')); T.play(s, 1, c('4c'));
  T.play(s, 0, c('9d')); T.play(s, 1, c('3c')); T.play(s, 2, c('5d'));
  assert.equal(s.over, true);
  assert.equal(sum(s.won), 3);
  assert.equal(T.auto(s), null);
});

// ---------- Call Break ----------

test('call break: the deal is even for every table, and a call is made once, from 1 up to the hand', () => {
  assert.deepEqual([3, 4, 5, 6].map(CB.sizeFor), [13, 13, 10, 8]);
  const g = CB.newGame(4, seeded(2));
  assert.deepEqual([g.phase, g.deal, g.dealer, g.hand.turn, g.hand.trump], ['call', 1, 0, 1, CB.SPADES]);
  assert.equal(CB.play(g, 1, g.hand.hands[1][0]), null, 'no card before the calls are in');
  for (const bad of [0, 14, 2.5, '3', null, undefined, NaN]) assert.equal(CB.call(g, 0, bad), false, `a call of ${JSON.stringify(bad)}`);
  for (const who of [-1, 4, '0', null]) assert.equal(CB.call(g, who, 3), false, `player ${JSON.stringify(who)}`);
  assert.equal(CB.call(g, 0, 3), true);
  assert.equal(CB.call(g, 0, 5), false, 'a call cannot be changed');
  assert.equal(g.phase, 'call');
  // The host skips: everyone who has not called calls 1.
  assert.deepEqual(CB.skip(g), { called: [1, 2, 3] });
  assert.deepEqual([g.calls, g.phase], [[3, 1, 1, 1], 'play']);
});

test('call break: make your call to score it, with 1 for each extra trick; fall short and you lose it', () => {
  assert.deepEqual([CB.points(3, 3), CB.points(3, 5), CB.points(3, 2), CB.points(1, 0), CB.points(8, 13)], [30, 32, -30, -10, 85]);
});

test('call break: whole games play out for every table, and the scores add up from the deals', () => {
  for (let n = 3; n <= 6; n++) {
    const rnd = seeded(n * 7), g = CB.newGame(n, rnd);
    let guard = 0;
    const totals = Array(n).fill(0);
    while (!g.over || g.phase !== 'scored') {
      assert.ok(++guard < 2000, 'the game ends');
      if (g.phase === 'scored') { CB.nextDeal(g); continue; }
      if (g.phase === 'call') { for (let i = 0; i < n; i++) assert.ok(CB.call(g, i, 1 + Math.floor(rnd() * 4))); continue; }
      const who = g.hand.turn, can = T.legal(g.hand, who);
      assert.ok(can.length, 'the player on turn can always play');
      if (g.hand.trick.length) {
        const led = suitOf(g.hand.trick[0][1]);
        if (g.hand.hands[who].some((card) => suitOf(card) === led)) assert.ok(can.every((card) => suitOf(card) === led), 'must follow suit');
      }
      const out = guard % 5 ? { res: CB.play(g, who, can[Math.floor(rnd() * can.length)]) } : CB.skip(g); // now and then the host skips
      assert.ok(out.res);
      if (g.phase === 'scored') {
        assert.equal(sum(g.hand.won), g.size, 'every trick is counted');
        g.results.forEach((pts, i) => { assert.equal(pts, CB.points(g.calls[i], g.hand.won[i])); totals[i] += pts; });
      }
    }
    assert.equal(g.deal, CB.DEALS);
    assert.deepEqual(g.scores, totals, `${n} players`);
    assert.equal(sum(g.tricks), g.size * CB.DEALS);
    assert.equal(CB.skip(g), null, 'nothing to skip when the game is over');
  }
});
