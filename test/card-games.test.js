// Rule tests for the trick kit (kit/tricks.js) and the card games built on it. Run them with node --test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suitOf, rankOf } from '../kit/rules.js';
import * as T from '../kit/tricks.js';
import * as CB from '../games/call-break/rules.js';
import * as HT from '../games/hearts/rules.js';
import * as JD from '../games/judgement/rules.js';
import * as MK from '../games/mendikot/rules.js';
import * as GF from '../games/go-fish/rules.js';
import * as OM from '../games/old-maid/rules.js';
import * as PR from '../games/president/rules.js';
import * as SN from '../games/snap/rules.js';
import * as HL from '../games/higher-lower/rules.js';
import * as CA from '../games/chase-the-ace/rules.js';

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

// ---------- Hearts ----------

test('hearts: a heart costs 1 and the Queen of spades 13, and the points of a hand go to whoever took them', () => {
  assert.deepEqual(cards('2h Ah Qs Ks Qd').map(HT.cost), [1, 1, 13, 0, 0]);
  const g = HT.newGame(3, seeded(3), 2, 2);
  assert.deepEqual([g.phase, g.deal, g.hand.turn, g.hand.trump], ['play', 1, 1, null]);
  g.hand = T.newHand([cards('Qs 3h'), cards('Ks 9h'), cards('2s 4d')], 1);
  assert.ok(HT.play(g, 1, c('Ks')));
  assert.equal(HT.play(g, 2, c('4d')), null, 'must follow the spade');
  assert.ok(HT.play(g, 2, c('2s')));
  assert.deepEqual(HT.play(g, 0, c('Qs')), { done: true, winner: 1 });
  assert.deepEqual([0, 1, 2].map((i) => HT.taken(g, i)), [0, 13, 0]);
  assert.ok(HT.play(g, 1, c('9h')));
  assert.ok(HT.play(g, 2, c('4d')));
  assert.ok(HT.play(g, 0, c('3h')));
  // Player 1 took the Queen and both hearts: every point there was. That is shooting the moon.
  assert.deepEqual([g.phase, g.moon, g.results, g.scores, g.over], ['scored', 1, [15, 0, 15], [15, 0, 15], false]);
  assert.deepEqual([g.hearts, g.queens], [[0, 2, 0], [0, 1, 0]]);
  assert.equal(HT.play(g, 1, c('9h')), null, 'the hand is over');
  assert.equal(HT.skip(g), null);
  HT.nextDeal(g);
  g.hand = T.newHand([cards('Ah 3d'), cards('Kh 9d'), cards('2h 4d')], 2);
  HT.play(g, 2, c('4d')); HT.play(g, 0, c('3d')); HT.play(g, 1, c('9d')); // no points in it
  HT.play(g, 1, c('Kh')); HT.play(g, 2, c('2h')); HT.play(g, 0, c('Ah'));
  assert.deepEqual([g.moon, g.results, g.scores, g.over], [0, [0, 3, 3], [15, 3, 18], true]);
});

test('hearts: whole games play out for every table, and each hand hands out every point in the pack', () => {
  for (let n = 3; n <= 6; n++) {
    const rnd = seeded(n * 11), g = HT.newGame(n, rnd);
    let guard = 0;
    while (!g.over) {
      assert.ok(++guard < 2000, 'the game ends');
      if (g.phase === 'scored') HT.nextDeal(g);
      const inPack = sum(g.hand.hands.flat().map(HT.cost));
      while (g.phase === 'play') {
        const can = T.legal(g.hand, g.hand.turn);
        assert.ok((guard++ % 4 ? HT.play(g, g.hand.turn, can[Math.floor(rnd() * can.length)]) : HT.skip(g)?.res), 'a card is played');
      }
      assert.equal(sum(g.results), g.moon === null ? inPack : inPack * (n - 1), `${n} players: the points of the hand`);
    }
    assert.equal(g.deal, HT.HANDS);
    assert.ok(sum(g.queens) === HT.HANDS, 'the Queen of spades is always in the pack');
  }
});

// ---------- Judgement ----------

test('judgement: bids go in turn from the player after the dealer, and the dealer may not make them add up', () => {
  const g = JD.newGame(3, seeded(4));
  assert.deepEqual([g.phase, g.deal, g.size, g.trump, g.dealer, g.bidder, g.hand.turn], ['bid', 1, 5, 0, 0, 1, 1]);
  assert.deepEqual(g.hand.hands.map((hand) => hand.length), [5, 5, 5]);
  assert.deepEqual(JD.bidsFor(g, 0), [], 'not your turn to bid');
  assert.equal(JD.bid(g, 0, 1), false);
  for (const bad of [-1, 6, 1.5, '2', null, undefined, NaN]) assert.equal(JD.bid(g, 1, bad), false, `a bid of ${JSON.stringify(bad)}`);
  assert.equal(JD.play(g, 1, g.hand.hands[1][0]), null, 'no card before the bids are in');
  assert.deepEqual(JD.bidsFor(g, 1), [0, 1, 2, 3, 4, 5]);
  assert.equal(JD.bid(g, 1, 2), true);
  assert.equal(JD.bid(g, 1, 3), false, 'a bid is made once');
  assert.equal(JD.bid(g, 2, 2), true);
  assert.deepEqual(JD.bidsFor(g, 0), [0, 2, 3, 4, 5], 'the dealer may not bid 1: that would make 5 for 5 tricks');
  assert.equal(JD.bid(g, 0, 1), false);
  // The host skips the dealer: the lowest bid that is allowed.
  assert.deepEqual(JD.skip(g), { who: 0, bid: 0 });
  assert.deepEqual([g.phase, g.bids], ['play', [0, 2, 2]]);
  // When the others have bid every trick already, the dealer cannot bid 0.
  const k = JD.newGame(3, seeded(4));
  JD.bid(k, 1, 5); JD.bid(k, 2, 0);
  assert.deepEqual(JD.bidsFor(k, 0), [1, 2, 3, 4, 5]);
  assert.deepEqual(JD.skip(k), { who: 0, bid: 1 });
});

test('judgement: exactly what you bid scores 10 and the bid, and anything else nothing', () => {
  assert.deepEqual([JD.points(0, 0), JD.points(2, 2), JD.points(5, 5), JD.points(2, 3), JD.points(1, 0)], [10, 12, 15, 0, 0]);
});

test('judgement: whole games play out for every table: five deals, one card fewer each time', () => {
  for (let n = 3; n <= 7; n++) {
    const rnd = seeded(n * 13), g = JD.newGame(n, rnd);
    const seen = [];
    let guard = 0;
    while (!g.over || g.phase !== 'scored') {
      assert.ok(++guard < 2000, 'the game ends');
      if (g.phase === 'scored') { JD.nextDeal(g); continue; }
      if (g.phase === 'bid') {
        if (g.bidder === (g.dealer + 1) % n) seen.push([g.size, g.trump]);
        const can = JD.bidsFor(g, g.bidder), who = g.bidder;
        assert.ok(guard % 3 ? JD.bid(g, who, can[Math.floor(rnd() * can.length)]) : JD.skip(g));
        if (g.phase === 'play') assert.notEqual(sum(g.bids), g.size, 'the bids never add up to the tricks');
        continue;
      }
      const can = T.legal(g.hand, g.hand.turn);
      assert.ok(guard % 4 ? JD.play(g, g.hand.turn, can[Math.floor(rnd() * can.length)]) : JD.skip(g).res);
      if (g.phase === 'scored') {
        assert.equal(sum(g.hand.won), g.size);
        assert.ok(g.results.some((pts) => !pts), 'at least one player missed');
      }
    }
    assert.deepEqual(seen, JD.SIZES.map((size, i) => [size, JD.TRUMPS[i]]), `${n} players`);
    assert.equal(sum(g.tricks), sum(JD.SIZES));
    assert.equal(JD.skip(g), null);
  }
});

// ---------- Mendikot ----------

test('mendikot: the first card that cannot follow suit cuts the trump, and tens count for the pair', () => {
  const g = MK.newGame(seeded(6), 3, 2);
  assert.deepEqual([g.phase, g.deal, g.dealer, g.hand.turn, g.hand.trump], ['play', 1, 0, 1, null]);
  assert.deepEqual([0, 1, 2, 3].map(MK.pairOf), [0, 1, 0, 1], 'partners sit across from each other');
  g.hand = T.newHand([cards('Th 2c Kd'), cards('Ah 9s 3d'), cards('Kh Ts 4d'), cards('2s Tc Td')], 1);
  assert.deepEqual(MK.play(g, 1, c('Ah')), { done: false, cut: false });
  assert.deepEqual(MK.play(g, 2, c('Kh')), { done: false, cut: false });
  assert.equal(MK.play(g, 0, c('Th')), null, 'not your turn');
  // Player 3 has no heart: the Two of spades makes spades the trump and takes the trick.
  assert.deepEqual(MK.play(g, 3, c('2s')), { done: false, cut: true });
  assert.deepEqual([g.hand.trump, g.cut], [0, 3]);
  assert.deepEqual(MK.play(g, 0, c('Th')), { done: true, winner: 3, cut: false });
  assert.deepEqual([MK.tensOf(g), MK.tricksOf(g)], [[0, 1], [0, 1]]);
  // The trump stays: the next off-suit card does not change it.
  assert.ok(MK.play(g, 3, c('Tc')));
  assert.deepEqual(MK.play(g, 0, c('2c')), { done: false, cut: false });
  assert.deepEqual(MK.play(g, 1, c('3d')), { done: false, cut: false });
  assert.deepEqual(MK.play(g, 2, c('Ts')), { done: true, winner: 2, cut: false }, 'the trump ten takes it');
  assert.equal(g.hand.trump, 0);
  assert.ok(MK.play(g, 2, c('4d'))); assert.ok(MK.play(g, 3, c('Td'))); assert.ok(MK.play(g, 0, c('Kd')));
  assert.deepEqual(MK.play(g, 1, c('9s')), { done: true, winner: 1, cut: false });
  // Two tens each, so the tricks decide: pair 1 has two of the three.
  assert.deepEqual(g.result, { pair: 1, tens: [2, 2], tricks: [1, 2], mendikot: false });
  assert.deepEqual([g.phase, g.wins, g.over, g.tens, g.tricks], ['scored', [0, 1], false, [0, 1, 2, 1], [0, 1, 1, 1]]);
  assert.equal(MK.play(g, 1, c('9s')), null);
});

test('mendikot: whole games end when a pair has two deals, and all four tens to one pair is a mendikot', () => {
  let mendikots = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const rnd = seeded(seed), g = MK.newGame(rnd);
    let guard = 0;
    while (!g.over) {
      assert.ok(++guard < 400, 'the game ends');
      if (g.phase === 'scored') MK.nextDeal(g);
      while (g.phase === 'play') {
        const can = T.legal(g.hand, g.hand.turn);
        assert.ok(guard++ % 4 ? MK.play(g, g.hand.turn, can[Math.floor(rnd() * can.length)]) : MK.skip(g).res);
      }
      const r = g.result;
      assert.equal(sum(r.tens), 4);
      assert.equal(sum(r.tricks), 13);
      assert.ok(r.tens[r.pair] > r.tens[1 - r.pair] || (r.tens[0] === 2 && r.tricks[r.pair] > r.tricks[1 - r.pair]), 'more tens, or with two each more tricks');
      assert.equal(r.mendikot, r.tens[r.pair] === 4);
      mendikots += r.mendikot;
    }
    assert.ok(g.deal <= 3 && g.wins[g.winner] === 2 && sum(g.wins) === g.deal);
    assert.equal(sum(g.tens), 4 * g.deal);
    assert.equal(MK.skip(g), null);
  }
  assert.ok(mendikots > 0, 'a mendikot turns up in 30 games');
});

// ---------- Go Fish ----------

test('go fish: the deal is 7 cards for two or three players and 5 for more, and the rest is the pond', () => {
  for (let n = 2; n <= 6; n++) {
    const s = GF.newGame(n, seeded(n));
    const size = n <= 3 ? 7 : 5;
    assert.equal(s.hands.flat().length + s.stock.length + 4 * s.books.flat().length, 52, `${n} players`);
    assert.ok(s.hands.every((hand) => hand.length === size || hand.length === size - 4), 'a full hand, or one that laid a book at once');
  }
});

test('go fish: a catch hands over every card of the rank and goes again; a miss fishes and the turn moves on', () => {
  const s = GF.newGame(3, seeded(2));
  s.hands = [cards('7s 7h 2c'), cards('7d 7c Kh'), cards('2s 2h 9d')];
  s.stock = cards('5s 2d Kd');
  s.turn = 0;
  assert.deepEqual([GF.targets(s, 0), GF.ranksOf(s, 0), GF.targets(s, 1)], [[1, 2], [1, 6], []]);
  for (const bad of [0, 3, -1, '1', null, 1.5]) assert.equal(GF.ask(s, 0, bad, 6), null, `asking player ${JSON.stringify(bad)}`);
  for (const bad of [12, 0, '6', null, 6.5]) assert.equal(GF.ask(s, 0, 1, bad), null, `asking for rank ${JSON.stringify(bad)}`);
  assert.equal(GF.ask(s, 1, 0, 6), null, 'not your turn');
  // Player 1 holds both other sevens: a book, and the same player goes again.
  assert.deepEqual(GF.ask(s, 0, 1, 6), { got: 2, drew: null, lucky: false, books: [6] });
  assert.deepEqual([s.hands[0], s.hands[1], s.books[0], s.turn, s.won], [cards('2c'), cards('Kh'), [6], 0, [2, 0, 0]]);
  // Player 1 has no two: go fish. The card from the pond is a king, so the turn moves on.
  assert.deepEqual(GF.ask(s, 0, 1, 1), { got: 0, drew: c('Kd'), lucky: false, books: [] });
  assert.deepEqual([s.turn, s.fished, s.stock.length], [1, [1, 0, 0], 2]);
  // Player 1 asks for kings and gets one; then asks player 2 and fishes the two of diamonds: not a king.
  assert.deepEqual(GF.ask(s, 1, 0, 12), { got: 1, drew: null, lucky: false, books: [] });
  assert.equal(s.turn, 1);
  assert.deepEqual(GF.ask(s, 1, 2, 12), { got: 0, drew: c('2d'), lucky: false, books: [] });
  assert.equal(s.turn, 2);
  // Player 2 asks player 1 for twos: one comes over. Then player 0: the fourth two makes the book.
  assert.deepEqual(GF.ask(s, 2, 1, 1), { got: 1, drew: null, lucky: false, books: [] });
  assert.deepEqual(GF.ask(s, 2, 0, 1), { got: 1, drew: null, lucky: false, books: [1] });
  // Player 0 gave away their last card and takes one from the pond to stay in.
  assert.deepEqual([s.hands[0], s.stock.length, s.turn], [cards('5s'), 0, 2]);
  // A lucky draw: the card fished is the rank asked for, so the asker goes again.
  const t = GF.newGame(2, seeded(3));
  t.hands = [cards('4s 9h'), cards('Jd Jc')];
  t.stock = cards('3s 4h');
  t.turn = 0;
  assert.deepEqual(GF.ask(t, 0, 1, 3), { got: 0, drew: c('4h'), lucky: true, books: [] });
  assert.equal(t.turn, 0);
  // The host skips: the turn moves on and nothing else changes.
  assert.equal(GF.skip(t), 0);
  assert.deepEqual([t.turn, t.hands[0].length, t.stock.length], [1, 3, 1]);
});

test('go fish: whole games end with all thirteen books made, for every table', () => {
  for (let n = 2; n <= 6; n++) {
    const rnd = seeded(n * 17), s = GF.newGame(n, rnd);
    let guard = 0;
    while (!s.over) {
      assert.ok(++guard < 5000, 'the game ends');
      const who = s.turn, to = GF.targets(s, who), ranks = GF.ranksOf(s, who);
      assert.ok(to.length && ranks.length, 'the player on turn can always ask somebody');
      if (guard % 9 === 0) { assert.equal(GF.skip(s), who); continue; }
      assert.ok(GF.ask(s, who, to[Math.floor(rnd() * to.length)], ranks[Math.floor(rnd() * ranks.length)]));
      assert.equal(s.hands.flat().length + s.stock.length + 4 * s.books.flat().length, 52, 'no card is lost');
      assert.ok(s.hands.every((hand) => hand.every((card) => hand.filter((o) => rankOf(o) === rankOf(card)).length < 4)), 'a book never stays in a hand');
    }
    assert.equal(s.books.flat().length, 13);
    assert.equal(new Set(s.books.flat()).size, 13);
    assert.equal(GF.skip(s), null);
  }
});

// ---------- Old Maid ----------

test('old maid: 51 cards are dealt, the first pairs go down at once, and nobody holds two of a rank', () => {
  for (let n = 2; n <= 8; n++) {
    const s = OM.newGame(n, seeded(n));
    assert.equal(s.hands.flat().length + 2 * sum(s.pairs), 51, `${n} players`);
    assert.ok(!s.hands.flat().includes(OM.LEFT_OUT), 'the Queen of clubs is out of the game');
    assert.ok(s.hands.every((hand) => new Set(hand.map(rankOf)).size === hand.length), 'no pair stays in a hand');
    assert.equal(s.hands.flat().filter((card) => rankOf(card) === OM.QUEEN).length % 2, 1, 'one Queen has no partner');
    assert.ok(s.hands[s.turn].length, 'the player on turn holds cards');
  }
});

test('old maid: you take from the player before you, a pair goes down, and an empty hand is out', () => {
  const s = OM.newGame(3, seeded(1));
  s.hands = [cards('5h Qs'), cards('5d 9c'), cards('9h')];
  s.out = []; s.turn = 1; s.pairs = [0, 0, 0];
  assert.equal(OM.source(s), 0);
  assert.equal(OM.draw(s, 0, 0), null, 'not your turn');
  for (const bad of [2, -1, 0.5, '0', null, undefined]) assert.equal(OM.draw(s, 1, bad), null, `place ${JSON.stringify(bad)}`);
  // Player 1 takes the five: a pair of fives goes down.
  assert.deepEqual(OM.draw(s, 1, 0), { from: 0, card: c('5h'), pair: 4 });
  assert.deepEqual([s.hands[0], s.hands[1], s.pairs, s.turn, OM.source(s)], [cards('Qs'), cards('9c'), [0, 1, 0], 2, 1]);
  // Player 2 takes player 1's last card and pairs it: both are out, and player 0 is left with the Queen.
  assert.deepEqual(OM.draw(s, 2, 0), { from: 1, card: c('9c'), pair: 8 });
  assert.deepEqual([s.over, s.loser, s.out, s.hands[0]], [true, 0, [2, 1], cards('Qs')]);
  assert.equal(OM.draw(s, 0, 0), null);
  assert.equal(OM.skip(s), null);
});

test('old maid: whole games end with one player holding a Queen and everyone else out, for every table', () => {
  for (let n = 2; n <= 8; n++) {
    const rnd = seeded(n * 19), s = OM.newGame(n, rnd);
    let guard = 0;
    while (!s.over) {
      assert.ok(++guard < 5000, 'the game ends');
      const who = s.turn, from = OM.source(s);
      assert.ok(from !== null && from !== who && s.hands[who].length && s.hands[from].length);
      const res = guard % 5 ? OM.draw(s, who, Math.floor(rnd() * s.hands[from].length)) : OM.skip(s);
      assert.ok(res);
      assert.equal(s.hands.flat().length + 2 * sum(s.pairs), 51, 'no card is lost');
    }
    assert.equal(sum(s.pairs), 25);
    assert.deepEqual([s.hands[s.loser].length, rankOf(s.hands[s.loser][0])], [1, OM.QUEEN], `${n} players`);
    assert.deepEqual([...s.out, s.loser].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i), 'everyone is out or the loser, once');
  }
});

// ---------- President ----------

test('president: one to four cards of a rank; on a pile as many cards, and higher, with the Ace on top', () => {
  assert.equal(PR.fits(cards('7s'), null), true);
  assert.equal(PR.fits(cards('7s 7h 7d 7c'), null), true);
  assert.equal(PR.fits(cards('7s 8s'), null), false, 'two ranks');
  assert.equal(PR.fits(cards('7s 7s'), null), false, 'the same card twice');
  for (const bad of [[], null, undefined, '7', [52], [-1], [1.5], ['6'], cards('7s 7h 7d 7c').concat(6)]) assert.equal(PR.fits(bad, null), false, JSON.stringify(bad));
  assert.equal(PR.fits(cards('9s 9h'), cards('8d 8c')), true);
  assert.equal(PR.fits(cards('8s 8h'), cards('8d 8c')), false, 'the same rank does not beat it');
  assert.equal(PR.fits(cards('9s'), cards('8d 8c')), false, 'as many cards as the pile');
  assert.equal(PR.fits(cards('As'), cards('Kd')), true);
  assert.equal(PR.fits(cards('2s'), cards('3d')), false, 'the Two is the lowest card');
});

test('president: the lowest card leads, a pass is for a pile only, and when all pass the last to play leads', () => {
  for (let n = 3; n <= 8; n++) {
    const s = PR.newGame(n, seeded(n));
    assert.equal(s.hands.flat().length, 52);
    assert.ok(s.hands[s.turn].includes(c('2c')), `${n} players: the Two of clubs leads`);
  }
  const s = PR.newGame(3, seeded(1));
  s.hands = [cards('5s 5h 9d'), cards('8s 8h Kd'), cards('3s 4h')];
  s.turn = 0;
  assert.equal(PR.pass(s, 0), null, 'no pass on a lead');
  assert.equal(PR.play(s, 1, cards('Kd')), null, 'not your turn');
  assert.equal(PR.play(s, 0, cards('5s 5d')), null, 'a card they do not hold');
  assert.deepEqual(PR.play(s, 0, cards('5s 5h')), { left: 1, place: null });
  assert.deepEqual([PR.canPlay(s, 1), PR.canPlay(s, 2), s.turn], [true, false, 1]);
  assert.equal(PR.play(s, 1, cards('Kd')), null, 'one card on a pair');
  assert.deepEqual(PR.play(s, 1, cards('8s 8h')), { left: 1, place: null });
  assert.equal(PR.canPlay(s, 2), false, 'player 2 has no pair');
  assert.deepEqual(PR.pass(s, 2), { cleared: false });
  // Both others have passed: the pile is cleared, and player 1, who played last, leads.
  assert.deepEqual(PR.pass(s, 0), { cleared: true });
  assert.deepEqual([s.pile, s.turn], [null, 1]);
  // Player 1 leads their last card and is out first. The others cannot beat a King.
  assert.deepEqual(PR.play(s, 1, cards('Kd')), { left: 0, place: 1 });
  assert.deepEqual([s.out, s.turn], [[1], 2]);
  assert.deepEqual(PR.pass(s, 2), { cleared: false });
  // Everyone still in has passed and the owner of the pile is out: the next player after them leads.
  assert.deepEqual(PR.pass(s, 0), { cleared: true });
  assert.equal(s.turn, 2);
  // The host skips a leader: their lowest card is played. Then a skip on a pile is a pass.
  assert.deepEqual(PR.skip(s), { who: 2, card: c('3s'), res: { left: 1, place: null } });
  assert.deepEqual(PR.play(s, 0, cards('9d')), { left: 0, place: 2 });
  assert.deepEqual([s.over, s.out], [true, [1, 0, 2]], 'one player is left with cards: the game is over');
  assert.equal(PR.skip(s), null);
});

test('president: whole games end with everyone in the order once, for every table', () => {
  for (let n = 3; n <= 8; n++) {
    const rnd = seeded(n * 23), s = PR.newGame(n, rnd);
    let guard = 0;
    while (!s.over) {
      assert.ok(++guard < 3000, 'the game ends');
      const who = s.turn, hand = s.hands[who];
      assert.ok(hand.length, 'the player on turn holds cards');
      // Every play that fits, from this hand: sets of one rank.
      const sets = [];
      for (const card of hand) for (let k = 1; k <= 4; k++) {
        const set = hand.filter((o) => rankOf(o) === rankOf(card)).slice(0, k);
        if (set.length === k && PR.fits(set, s.pile?.cards)) sets.push(set);
      }
      assert.equal(sets.length > 0, PR.canPlay(s, who), 'canPlay agrees with the plays there are');
      if (guard % 7 === 0) { assert.ok(PR.skip(s).res); continue; }
      if (sets.length && rnd() < 0.8) assert.ok(PR.play(s, who, sets[Math.floor(rnd() * sets.length)]));
      else assert.ok(PR.pass(s, who) || PR.play(s, who, sets[0]), 'a leader must play');
    }
    assert.deepEqual([...s.out].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i), `${n} players`);
    assert.equal(s.hands.filter((hand) => hand.length).length, 1, 'one player is left with cards');
  }
});

// ---------- Snap ----------

test('snap: the first snap at a pair takes the pile, a snap at no pair costs a point and a freeze', () => {
  const tune = { pairs: 2, turn: 100, open: 300, frozen: 500, show: 200 };
  const s = SN.newGame(['a', 'b'], 0, tune, seeded(3));
  assert.equal(SN.tick(s, 150), null, 'not yet');
  assert.equal(SN.snap(s, 'a', 160), null, 'no pile: a snap is not counted');
  assert.equal(SN.tick(s, 200), 'turn');
  assert.equal(SN.snap(s, 'a', 210), 'wrong');
  assert.deepEqual([s.score.get('a'), s.wrong.get('a')], [-1, 1]);
  assert.equal(SN.snap(s, 'a', 400), null, 'frozen');
  assert.equal(SN.snap(s, 'x', 400), null, 'not a player');
  let now = 200, what;
  while ((what = SN.tick(s, now += 100)) === 'turn');
  assert.equal(what, 'pair');
  const n = s.pile.length;
  assert.equal(rankOf(s.pile.at(-1)), rankOf(s.pile.at(-2)));
  assert.notEqual(s.pile.at(-1), s.pile.at(-2), 'two cards, not one card twice');
  assert.equal(SN.snap(s, 'b', now + 1), 'snap');
  assert.deepEqual([s.score.get('b'), s.snaps.get('b'), s.pile.length, s.done], [n, 1, 0, 1]);
  assert.equal(SN.snap(s, 'a', now + 800), null, 'the pile is gone: a late snap is not counted');
  // The second pair is left alone: it passes, and that was the last pair.
  now += 200;
  while ((what = SN.tick(s, now += 100)) === 'turn');
  assert.equal(what, 'pair');
  assert.equal(SN.tick(s, now + 299), null, 'the pair stays open');
  assert.equal(SN.tick(s, now + 300), 'over');
  assert.equal(SN.snap(s, 'b', now + 301), null);
});

test('snap: a pair comes within eight cards, never in the first two, and a game is its number of pairs', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = SN.newGame(['a'], 0, SN.QUICK_TUNE, seeded(seed));
    let now = 0, run = 0, pairs = 0, what;
    while ((what = SN.tick(s, now += 2000)) !== 'over') {
      assert.ok(now < 2e6, 'the game ends');
      run++;
      if (what !== 'pair') { assert.ok(run < 8, 'no long wait'); continue; }
      assert.ok(run >= 3, 'two cards first');
      pairs++;
      run = 0;
      if (seed % 2) SN.snap(s, 'a', now + 1);
    }
    assert.equal(pairs, SN.QUICK_TUNE.pairs);
  }
});

// ---------- Higher or Lower ----------

test('higher or lower: the Ace is highest, a long shot pays more and the same rank pays nobody', () => {
  assert.deepEqual(['2s', '7h', 'Kd', 'Ac'].map((x) => [HL.pays(c(x), 'higher'), HL.pays(c(x), 'lower')]), [[1, 0], [2, 2], [12, 1], [0, 1]]);
  assert.deepEqual([HL.turnOf(c('Kd'), c('Ac')), HL.turnOf(c('2s'), c('Ah')), HL.turnOf(c('9s'), c('3h')), HL.turnOf(c('9s'), c('9h'))], ['higher', 'higher', 'lower', 'same']);
  assert.equal(HL.gain(c('Kd'), c('Ac'), 'higher'), 12);
  assert.equal(HL.gain(c('Kd'), c('Ac'), 'lower'), 0);
  assert.equal(HL.gain(c('Kd'), c('Kc'), 'lower'), 0, 'the same rank');
  for (const bad of [...BAD, 'same', 'Higher']) assert.equal(HL.gain(c('5d'), c('9c'), bad), 0);
  // Every card pays something one way or the other, and a guess that cannot be right pays nothing.
  for (let card = 0; card < 52; card++) assert.ok(HL.pays(card, 'higher') + HL.pays(card, 'lower') > 0);
  const cards = HL.cardsFor(12, seeded(5));
  assert.deepEqual([cards.length, new Set(cards).size], [13, 13], 'a first card and twelve to guess, no card twice');
});

// ---------- Chase the Ace ----------

test('chase the ace: keep or swap in turn, a King blocks, the dealer swaps with the deck and the lowest card takes a strike', () => {
  const s = CA.newGame(4, seeded(2));
  assert.deepEqual([s.round, s.dealer, s.turn, new Set(s.cards).size, s.deck.length], [1, 0, 1, 4, 48]);
  s.cards = cards('5h 9s Kd 2c');
  s.deck = cards('7s As');
  assert.equal(CA.act(s, 0, false), null, 'not the dealer yet');
  for (const bad of BAD) assert.equal(CA.act(s, 1, bad), null);
  assert.deepEqual(CA.act(s, 1, true), { did: 'blocked', with: 2, losers: null });
  assert.deepEqual([s.cards, s.kings, s.turn], [cards('5h 9s Kd 2c'), [2], 2], 'the King is shown and nothing moves');
  assert.deepEqual(CA.act(s, 2, false), { did: 'kept', with: null, losers: null });
  assert.deepEqual(CA.act(s, 3, true), { did: 'swapped', with: 0, losers: null });
  assert.deepEqual([s.cards, s.turn], [cards('2c 9s Kd 5h'), 0], 'the last player swaps with the dealer');
  assert.equal(CA.next(s), false, 'the deal is not over');
  assert.deepEqual(CA.act(s, 0, true), { did: 'swapped', with: null, losers: [0] });
  assert.deepEqual([s.cards[0], s.strikes, s.swaps, s.keeps, s.shown, s.turn], [c('As'), [1, 0, 0, 0], [1, 0, 0, 1], [0, 1, 1, 0], true, null], 'the Ace is the lowest card');
  assert.equal(CA.act(s, 1, false), null, 'the cards are turned');
  assert.equal(CA.skip(s), null);
  assert.equal(CA.next(s), true);
  assert.deepEqual([s.round, s.dealer, s.turn, s.kings, s.shown, s.losers], [2, 1, 2, [], false, []], 'the deal passes on');
  // Equal lowest cards take a strike each.
  s.cards = cards('3h Qs 3d 8c');
  for (const who of [2, 3, 0, 1]) assert.ok(CA.act(s, who, false));
  assert.deepEqual([s.losers, s.strikes], [[0, 2], [2, 0, 1, 0]]);
});

test('chase the ace: whole games end after their deals, for every table', () => {
  for (let n = 3; n <= 12; n++) {
    const rnd = seeded(n * 31), s = CA.newGame(n, rnd);
    let guard = 0;
    while (!s.over || !s.shown) {
      assert.ok(++guard < 500, 'the game ends');
      if (s.shown) { assert.equal(CA.next(s), true); continue; }
      const before = [...s.cards, ...s.deck].sort((a, b) => a - b);
      assert.ok(guard % 5 ? CA.act(s, s.turn, rnd() < 0.5) : CA.skip(s).res);
      // No card is made or lost: a swap with the deck leaves the old card out.
      assert.ok([...s.cards, ...s.deck].every((card) => before.includes(card)) && new Set(s.cards).size === n);
    }
    assert.equal(s.round, CA.ROUNDS);
    assert.equal(CA.next(s), false);
    assert.ok(sum(s.strikes) >= CA.ROUNDS, `${n} players: a strike or more every deal`);
    assert.deepEqual(s.swaps.map((x, i) => x + s.keeps[i] <= CA.ROUNDS), Array(n).fill(true));
  }
});
