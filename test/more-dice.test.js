// The dice games: Pig, Liar's Dice and Five Dice. Rules only; the screens are checked on test/table.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PG from '../games/pig/rules.js';
import * as LD from '../games/liars-dice/rules.js';
import * as FD from '../games/five-dice/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const always = (face) => () => (face - 0.5) / 6; // a die that always shows this face
const faces = (...list) => { let i = 0; return () => (list[i++ % list.length] - 0.5) / 6; }; // dice that show these faces in turn

// ---------- Pig ----------

test('pig: a roll adds to the turn total, a 1 loses it, and the bank keeps it', () => {
  const s = PG.newGame(3);
  assert.deepEqual(PG.roll(s, 0, always(4)), { face: 4, bust: false, lost: 0, won: false });
  PG.roll(s, 0, always(6));
  assert.equal(s.total, 10);
  assert.deepEqual(PG.roll(s, 0, always(1)), { face: 1, bust: true, lost: 10, won: false });
  assert.deepEqual([s.scores, s.turn, s.total], [[0, 0, 0], 1, 0]);
  PG.roll(s, 1, always(5));
  PG.roll(s, 1, always(3));
  assert.deepEqual(PG.bank(s, 1), { banked: 8 });
  assert.deepEqual([s.scores, s.turn, s.total], [[0, 8, 0], 2, 0]);
});

test('pig: only the player on turn may act, and an empty turn cannot be banked', () => {
  const s = PG.newGame(2);
  assert.equal(PG.roll(s, 1, always(6)), null);
  assert.equal(PG.roll(s, -1, always(6)), null);
  assert.equal(PG.bank(s, 0), null); // nothing rolled yet
  PG.roll(s, 0, always(2));
  assert.equal(PG.bank(s, 1), null);
  assert.deepEqual([s.scores, s.turn, s.total], [[0, 0], 0, 2]);
  PG.pass(s); // the host skips: the turn ends and nothing is banked
  assert.deepEqual([s.scores, s.turn, s.total], [[0, 0], 1, 0]);
});

test('pig: the turn that reaches the goal wins at once', () => {
  const s = PG.newGame(2, 15);
  PG.roll(s, 0, always(6));
  PG.bank(s, 0);
  PG.roll(s, 1, always(1));
  PG.roll(s, 0, always(5));
  assert.equal(s.winner, null); // 6 banked and 5 in hand: 11
  assert.equal(PG.roll(s, 0, always(4)).won, true); // 15
  assert.deepEqual([s.scores, s.winner, s.total], [[15, 0], 0, 0]);
  assert.equal(PG.roll(s, 0, always(6)), null); // the game is over
  assert.equal(PG.bank(s, 0), null);
  PG.pass(s);
  assert.equal(s.turn, 0);
});

test('pig: a whole game of random play ends with a winner on the goal', () => {
  for (const n of [2, 5, 8]) {
    const rnd = seeded(n), s = PG.newGame(n);
    let steps = 0;
    while (s.winner == null) {
      assert.ok(++steps < 20000, 'the game does not end');
      const who = s.turn;
      assert.equal(PG.roll(s, (who + 1) % n, rnd), null); // out of turn
      if (s.total > 0 && rnd() < 0.4) PG.bank(s, who); else PG.roll(s, who, rnd);
      assert.ok(s.total >= 0 && s.turn >= 0 && s.turn < n);
    }
    assert.ok(s.scores[s.winner] >= s.goal);
    assert.ok(s.scores.every((score, i) => i === s.winner || score < s.goal));
  }
});

// ---------- Liar's Dice ----------

test('liars dice: everyone starts with five sorted dice, and a bid reads as words', () => {
  const s = LD.newGame(4, LD.DICE, seeded(3));
  assert.deepEqual(s.left, [5, 5, 5, 5]);
  assert.equal(LD.onTable(s), 20);
  for (const mine of s.dice) {
    assert.equal(mine.length, 5);
    assert.ok(mine.every((d, i) => d >= 1 && d <= 6 && (i === 0 || mine[i - 1] <= d)));
  }
  assert.equal(LD.bidText(4, 5), 'four 5s');
  assert.equal(LD.bidText(1, 6), 'one 6');
  assert.equal(LD.bidText(0, 2), 'no 2s');
  assert.equal(LD.cap(LD.bidText(30, 6)), 'Thirty 6s');
});

test('liars dice: a raise is more dice, or as many of a higher face', () => {
  const bid = { n: 4, face: 5 };
  assert.equal(LD.raises(null, 10, 1, 1), true);
  assert.equal(LD.raises(bid, 10, 4, 6), true);
  assert.equal(LD.raises(bid, 10, 5, 1), true);
  assert.equal(LD.raises(bid, 10, 4, 5), false); // the same bid
  assert.equal(LD.raises(bid, 10, 4, 2), false);
  assert.equal(LD.raises(bid, 10, 3, 6), false);
  assert.equal(LD.raises(bid, 10, 11, 1), false); // more dice than the table holds
  for (const bad of [[0, 3], [2, 0], [2, 7], [2.5, 3], ['2', 3], [2, null], [NaN, 1]]) assert.equal(LD.raises(null, 10, ...bad), false, String(bad));
  assert.deepEqual(LD.lowestRaise(null, 10), { n: 1, face: 1 });
  assert.deepEqual(LD.lowestRaise(bid, 10), { n: 4, face: 6 });
  assert.deepEqual(LD.lowestRaise({ n: 4, face: 6 }, 10), { n: 5, face: 1 });
  assert.equal(LD.lowestRaise({ n: 10, face: 6 }, 10), null); // nothing is higher: the next player must call
});

test('liars dice: bids go round in turn, and nobody may call before the first bid', () => {
  const s = LD.newGame(3, 2, seeded(5));
  assert.equal(LD.call(s, 0), null); // no bid yet
  assert.equal(LD.bid(s, 1, 1, 2), null); // not their turn
  assert.equal(LD.bid(s, 0, 7, 2), null); // only six dice on the table
  assert.deepEqual(LD.bid(s, 0, 2, 3), { n: 2, face: 3, by: 0 });
  assert.equal(s.turn, 1);
  assert.equal(LD.bid(s, 1, 2, 3), null); // not a raise
  assert.equal(LD.bid(s, 1, 2, '4'), null);
  assert.ok(LD.bid(s, 1, 2, 4));
  assert.equal(LD.call(s, 0), null); // not their turn
  assert.equal(s.turn, 2);
});

test('liars dice: a true bid costs the caller a die, a lie costs the bidder one, and the loser opens', () => {
  const s = LD.newGame(3, 2, seeded(1));
  s.dice = [[5, 5], [2, 5], [1, 6]]; // three 5s on the table, and ones are not wild
  LD.bid(s, 0, 3, 5);
  assert.deepEqual(LD.call(s, 1), { caller: 1, bidder: 0, n: 3, face: 5, count: 3, truth: true, loser: 1 });
  assert.deepEqual(s.left, [2, 1, 2]);
  assert.equal(LD.bid(s, 1, 4, 1), null); // nothing more until the next round is dealt
  assert.equal(LD.call(s, 2), null);
  assert.equal(LD.nextRound(s, seeded(2)), true);
  assert.deepEqual([s.turn, s.bid, s.shown, s.dice.map((d) => d.length)], [1, null, null, [2, 1, 2]]);
  assert.equal(LD.nextRound(s), false); // only after a call

  s.dice = [[5, 5], [2], [1, 6]];
  LD.bid(s, 1, 3, 5);
  const res = LD.call(s, 2); // only two 5s: the bidder lied, loses the last die and is out
  assert.deepEqual([res.count, res.truth, res.loser], [2, false, 1]);
  assert.deepEqual([s.left, s.out, s.winner], [[2, 0, 2], [1], null]);
  LD.nextRound(s, seeded(3));
  assert.equal(s.turn, 2); // the loser is out, so the next player in turn opens
  assert.deepEqual(s.dice[1], []);
});

test('liars dice: the last player with dice wins, and the others rank by when they went out', () => {
  const s = LD.newGame(3, 1, seeded(1));
  s.dice = [[2], [3], [4]];
  LD.bid(s, 0, 3, 6);
  LD.call(s, 1); // a lie: player 0 is out first
  LD.nextRound(s, seeded(4));
  assert.equal(s.turn, 1);
  s.dice = [[], [3], [3]];
  LD.bid(s, 1, 2, 3);
  LD.call(s, 2); // true: the caller is out
  assert.equal(s.winner, 1);
  assert.deepEqual(LD.ranking(s), [[1], [2], [0]]);
  assert.equal(LD.nextRound(s), false);
  assert.equal(LD.bid(s, 1, 1, 1), null);
});

test('liars dice: a whole game of random legal play ends, for every table size', () => {
  for (let n = 2; n <= 6; n++) {
    const rnd = seeded(n * 7), s = LD.newGame(n, LD.DICE, rnd);
    let steps = 0, before = LD.onTable(s);
    while (s.winner == null) {
      assert.ok(++steps < 20000, 'the game does not end');
      const total = LD.onTable(s), low = LD.lowestRaise(s.bid, total);
      assert.ok(s.left[s.turn] > 0, 'a player without dice is on turn');
      assert.equal(LD.bid(s, s.turn, s.bid?.n ?? 0, 1), null); // never a raise
      if (s.bid && (!low || rnd() < 0.35)) {
        const res = LD.call(s, s.turn);
        assert.equal(res.truth, s.dice.flat().filter((d) => d === res.face).length >= res.n);
        assert.equal(LD.onTable(s), before - 1);
        before--;
        if (s.winner == null) {
          assert.equal(LD.nextRound(s, rnd), true);
          assert.deepEqual(s.dice.map((d) => d.length), s.left); // everyone rolls the dice they have left
        }
      } else {
        const more = low.n < total && rnd() < 0.3;
        assert.ok(more ? LD.bid(s, s.turn, low.n + 1, 1 + Math.floor(rnd() * 6)) : LD.bid(s, s.turn, low.n, low.face));
      }
    }
    assert.equal(s.left.filter(Boolean).length, 1);
    const rank = LD.ranking(s);
    assert.deepEqual(rank.flat().sort(), [...Array(n).keys()]);
    assert.equal(rank[0][0], s.winner);
    assert.equal(rank.at(-1)[0], s.out[0]); // the first one out is last
  }
});

// ---------- Five Dice ----------

test('five dice: every box scores as the sheet says', () => {
  const cases = [
    ['ones', [1, 1, 3, 4, 1], 3], ['twos', [2, 3, 4, 5, 6], 2], ['threes', [1, 2, 4, 5, 6], 0], ['fours', [4, 4, 4, 4, 4], 20],
    ['fives', [5, 1, 5, 2, 5], 15], ['sixes', [6, 6, 1, 1, 1], 12],
    ['house', [3, 3, 3, 6, 6], 21], ['house', [3, 3, 3, 3, 6], 0], ['house', [4, 4, 4, 4, 4], 0], ['house', [1, 1, 2, 2, 3], 0],
    ['four', [2, 2, 2, 2, 6], 8], ['four', [6, 6, 6, 6, 6], 24], ['four', [5, 5, 5, 2, 2], 0],
    ['little', [3, 1, 2, 5, 4], 30], ['little', [2, 3, 4, 5, 6], 0], ['little', [1, 2, 3, 4, 4], 0],
    ['big', [6, 2, 4, 3, 5], 30], ['big', [1, 2, 3, 4, 5], 0],
    ['choice', [6, 5, 1, 2, 2], 16], ['five', [3, 3, 3, 3, 3], 50], ['five', [3, 3, 3, 3, 2], 0], ['nonsense', [6, 6, 6, 6, 6], 0],
  ];
  for (const [box, dice, points] of cases) assert.equal(FD.score(box, dice), points, `${box} ${dice}`);
  assert.equal(FD.BOXES.length, 12);
  assert.equal(new Set(FD.BOXES.map(([id]) => id)).size, 12);
});

test('five dice: three rolls, kept dice stay, and a kept die can be freed again', () => {
  const s = FD.newGame(2);
  assert.equal(FD.keep(s, 0, [0]), null); // nothing to keep before the first roll
  assert.equal(FD.choose(s, 0, 'choice'), null); // and nothing to score
  assert.deepEqual(FD.roll(s, 0, faces(6, 6, 2, 3, 4)), [6, 6, 2, 3, 4]);
  assert.deepEqual(FD.keep(s, 0, [0, 1, 2]), [true, true, true, false, false]);
  assert.deepEqual(FD.keep(s, 0, [0, 1]), [true, true, false, false, false]); // the 2 is free again
  assert.deepEqual(FD.roll(s, 0, always(1)), [6, 6, 1, 1, 1]);
  for (const bad of [[5], [-1], [0.5], ['0'], [0, 1, 2, 3, 4, 0], 'all', null, { 0: 1 }]) assert.equal(FD.keep(s, 0, bad), null, JSON.stringify(bad));
  FD.keep(s, 0, [0, 1, 2, 3, 4]);
  assert.equal(FD.roll(s, 0, always(3)), null); // all five kept: a roll would be wasted
  FD.keep(s, 0, [0, 1]);
  assert.deepEqual(FD.roll(s, 0, always(6)), [6, 6, 6, 6, 6]);
  assert.equal(FD.roll(s, 0, always(2)), null); // no fourth roll
  assert.equal(FD.keep(s, 0, [0]), null); // nothing left to keep them for
  assert.deepEqual(s.hands[1], { dice: [0, 0, 0, 0, 0], keep: [false, false, false, false, false], rolls: 0, done: null }); // the other player's dice are their own
});

test('five dice: a box is used once, and the open boxes come best first', () => {
  const s = FD.newGame(2);
  FD.roll(s, 0, faces(5, 5, 5, 2, 2));
  assert.deepEqual(FD.options(s, 0).slice(0, 4), [['house', 19], ['choice', 19], ['fives', 15], ['twos', 4]]);
  for (const bad of ['yacht', '__proto__', 'constructor', 7, null, undefined, ['house']]) assert.equal(FD.choose(s, 0, bad), null, String(bad));
  assert.equal(FD.choose(s, 1, 'house'), null); // player 1 has not rolled
  assert.equal(FD.choose(s, 0, 'house'), 19);
  assert.equal(FD.choose(s, 0, 'choice'), null); // one box a round
  assert.equal(FD.roll(s, 0, always(6)), null);
  assert.equal(FD.nextRound(s), false); // player 1 has not chosen
  FD.finish(s, always(4)); // the clock ran out: player 1 gets 4 4 4 4 4 in the best open box
  assert.deepEqual(s.sheets[1], { five: 50 });
  assert.equal(FD.nextRound(s), true);
  assert.equal(s.round, 2);
  assert.ok(!FD.open(s, 0).includes('house'));
  FD.roll(s, 0, faces(5, 5, 5, 2, 2));
  assert.equal(FD.choose(s, 0, 'house'), null); // used in round 1
  assert.equal(FD.options(s, 0)[0][0], 'choice');
  assert.deepEqual([FD.total(s, 0), FD.total(s, 1)], [19, 50]);
});

test('five dice: when the clock runs out a player keeps the dice they hold', () => {
  const s = FD.newGame(3, 2);
  FD.roll(s, 0, faces(1, 2, 3, 4, 5));
  FD.roll(s, 1, faces(6, 6, 6, 6, 1));
  FD.choose(s, 1, 'sixes');
  FD.finish(s, faces(2, 2, 2, 3, 3)); // player 0 keeps 1 2 3 4 5; player 2 never rolled and gets one roll
  assert.deepEqual(s.sheets, [{ little: 30 }, { sixes: 24 }, { house: 12 }]); // 12 in Full House or in Choice: the first on the sheet takes it
  assert.equal(FD.allDone(s), true);
});

test('five dice: a whole game of random play fills every box, for every table size', () => {
  for (const n of [2, 5, 8]) {
    const rnd = seeded(n + 40), s = FD.newGame(n);
    for (let round = 1; round <= FD.ROUNDS; round++) {
      assert.equal(s.round, round);
      for (let who = 0; who < n; who++) {
        if (rnd() < 0.15) continue; // away: the clock chooses for them
        const rolls = 1 + Math.floor(rnd() * 3);
        for (let k = 0; k < rolls; k++) {
          if (k) FD.keep(s, who, [0, 1, 2, 3, 4].filter(() => rnd() < 0.4));
          FD.roll(s, who, rnd);
        }
        assert.ok(s.hands[who].dice.every((d) => d >= 1 && d <= 6));
        const opts = FD.options(s, who);
        assert.equal(opts.length, FD.ROUNDS - round + 1);
        assert.ok(opts.every(([, points], i) => i === 0 || opts[i - 1][1] >= points));
        const [box, points] = opts[Math.floor(rnd() * opts.length)];
        assert.equal(FD.choose(s, who, box), points);
        assert.equal(FD.choose(s, who, box), null);
      }
      if (!FD.allDone(s)) assert.equal(FD.nextRound(s), false); // the round is not over yet
      FD.finish(s, rnd);
      assert.equal(FD.allDone(s), true);
      assert.equal(FD.nextRound(s), round < FD.ROUNDS);
    }
    assert.equal(s.over, true);
    assert.equal(FD.roll(s, 0, rnd), null);
    for (let who = 0; who < n; who++) {
      assert.deepEqual(Object.keys(s.sheets[who]).sort(), FD.BOXES.map(([id]) => id).sort());
      assert.ok(FD.total(s, who) >= 0 && FD.total(s, who) <= 297); // the best sheet there is
    }
  }
});
