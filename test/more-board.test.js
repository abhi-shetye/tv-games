import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as MA from '../games/mancala/rules.js';
import * as MI from '../games/mills/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const pickOne = (list, rnd) => list[Math.floor(rnd() * list.length)];
const total = (pits) => pits.reduce((a, b) => a + b, 0);

// ---------- Mancala ----------

// A game in the middle, with the pits given: six, a store, six, a store.
const mancala = (pits, turn = 0) => ({ ...MA.newGame(), pits: [...pits], turn });

test('mancala: seeds are sown one by one, a last seed in your store plays again, and the other store is passed by', () => {
  const s = MA.newGame();
  assert.deepEqual(s.pits, [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]);
  assert.deepEqual(MA.sow(s, 0, 2), { sown: 4, again: true, captured: 0, swept: null });
  assert.deepEqual(s.pits, [4, 4, 0, 5, 5, 5, 1, 4, 4, 4, 4, 4, 4, 0]);
  assert.equal(s.turn, 0); // the last seed fell in the store
  assert.equal(s.last, 2);
  assert.equal(MA.sow(s, 0, 5).again, false);
  assert.deepEqual(s.pits, [4, 4, 0, 5, 5, 0, 2, 5, 5, 5, 5, 4, 4, 0]);
  assert.equal(s.turn, 1);
  assert.equal(MA.sow(s, 1, 1).again, true); // player 1's second pit: five seeds, the last one into their own store
  assert.deepEqual(s.pits, [4, 4, 0, 5, 5, 0, 2, 5, 0, 6, 6, 5, 5, 1]);
  assert.equal(s.last, 8);

  const far = mancala([1, 0, 1, 0, 0, 10, 0, 1, 1, 1, 1, 1, 1, 0]);
  MA.sow(far, 0, 5); // ten seeds: own store, six pits across, past the other store, then three of their own
  assert.deepEqual(far.pits, [2, 1, 2, 0, 0, 0, 1, 2, 2, 2, 2, 2, 2, 0]);
});

test('mancala: a last seed in an empty pit of your own captures what lies across, and only then', () => {
  const s = mancala([1, 0, 0, 0, 0, 3, 0, 2, 2, 2, 2, 5, 2, 0]);
  assert.deepEqual(MA.sow(s, 0, 0), { sown: 1, again: false, captured: 6, swept: null }); // pit 1 lies across from pit 11
  assert.deepEqual(s.pits, [0, 0, 0, 0, 0, 3, 6, 2, 2, 2, 2, 0, 2, 0]);
  assert.equal(s.turn, 1);

  const bare = mancala([1, 0, 2, 0, 0, 3, 0, 2, 2, 2, 2, 0, 2, 0]);
  assert.equal(MA.sow(bare, 0, 0).captured, 0); // nothing across: the seed stays where it fell
  assert.equal(bare.pits[1], 1);

  const theirs = mancala([0, 0, 0, 0, 1, 2, 0, 0, 5, 0, 0, 0, 3, 0]);
  assert.equal(MA.sow(theirs, 0, 5).captured, 0); // the last seed fell in an empty pit of the other player
  assert.deepEqual(theirs.pits, [0, 0, 0, 0, 1, 0, 1, 1, 5, 0, 0, 0, 3, 0]);
});

test('mancala: a bare side ends the game, the other player keeps their seeds, and equal stores are a draw', () => {
  const s = mancala([0, 0, 0, 0, 0, 1, 20, 3, 0, 0, 4, 0, 0, 20]);
  const res = MA.sow(s, 0, 5);
  assert.deepEqual(res.swept, { who: 1, seeds: 7 });
  assert.deepEqual(s.pits, [0, 0, 0, 0, 0, 0, 21, 0, 0, 0, 0, 0, 0, 27]);
  assert.equal(s.over, true);
  assert.equal(s.winner, 1);
  assert.deepEqual(MA.score(s), [21, 27]);
  assert.equal(MA.sow(s, 1, 0), null); // the game is over

  const even = mancala([0, 0, 0, 0, 0, 1, 23, 0, 0, 0, 0, 0, 0, 24]);
  MA.sow(even, 0, 5);
  assert.equal(even.over, true);
  assert.equal(even.winner, null);
});

test('mancala: what a phone may not do is refused, and a skipped turn passes', () => {
  const s = mancala([4, 0, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]);
  const before = JSON.stringify(s);
  for (const pit of [-1, 6, 1.5, '2', null, undefined, {}, [0], NaN]) assert.equal(MA.sow(s, 0, pit), null, String(pit));
  assert.equal(MA.sow(s, 0, 1), null); // an empty pit
  assert.equal(MA.sow(s, 1, 0), null); // not their turn
  assert.equal(MA.sow(s, -1, 0), null); // not a player
  assert.equal(JSON.stringify(s), before);
  MA.pass(s);
  assert.equal(s.turn, 1);
  assert.ok(MA.sow(s, 1, 0));

  assert.equal(MA.story({ sown: 5, again: true, captured: 0 }, 'Asha'), 'Asha sowed 5 and goes again.');
  assert.equal(MA.story({ sown: 5, again: true, captured: 0 }, 'Asha', true), 'You sowed 5 and go again.');
  assert.equal(MA.story({ sown: 1, again: false, captured: 6 }, 'Asha'), 'Asha sowed 1 and captured 6.');
  assert.equal(MA.story({ sown: 3, again: false, captured: 0 }, 'Asha'), 'Asha sowed 3.');
});

test('mancala: whole games of random play end, and no seed is ever lost', () => {
  for (const [seed, seeds] of [[1, 4], [2, 4], [3, 4], [4, 1], [5, 1]]) { // 1 seed a pit is the short game
    const rnd = seeded(seed), s = MA.newGame(seeds);
    let moves = 0;
    while (!s.over) {
      const who = s.turn;
      const open = [0, 1, 2, 3, 4, 5].filter((n) => s.pits[who * 7 + n]);
      assert.ok(open.length, 'the player to move has a pit to sow');
      assert.ok(MA.sow(s, who, pickOne(open, rnd)));
      assert.equal(total(s.pits), seeds * 12);
      assert.ok(++moves < 2000, 'the game ends');
    }
    const [a, b] = MA.score(s);
    assert.equal(a + b, seeds * 12); // every seed is in a store
    assert.equal(s.winner, a === b ? null : a > b ? 0 : 1);
  }
});

// ---------- Mills ----------

// A game after the placing: the points each player stands on.
function mills(mine, theirs, turn = 0, opts = {}) {
  const s = MI.newGame(opts);
  for (const i of mine) s.cells[i] = 0;
  for (const i of theirs) s.cells[i] = 1;
  return Object.assign(s, { hand: [0, 0], turn });
}

test('mills: the board is three squares joined at the middle of each side', () => {
  assert.equal(MI.POINTS.length, 24);
  assert.equal(new Set(MI.POINTS.map(([c, r]) => r * 7 + c)).size, 24);
  assert.equal(MI.LINES.length, 16);
  MI.POINTS.forEach(([c, r], i) => {
    assert.equal(MI.LINES.filter((l) => l.includes(i)).length, 2, `point ${i} lies on two lines`);
    for (const k of MI.NEXT[i]) {
      assert.ok(MI.NEXT[k].includes(i), `${i} and ${k} are neighbours both ways`);
      const [kc, kr] = MI.POINTS[k];
      assert.ok(kc === c || kr === r, `${i} and ${k} lie on one straight line`);
    }
  });
  for (const [a, b, c] of MI.LINES) { // straight, and evenly spaced
    const [[ax, ay], [bx, by], [cx, cy]] = [MI.POINTS[a], MI.POINTS[b], MI.POINTS[c]];
    assert.deepEqual([bx - ax, by - ay], [cx - bx, cy - by]);
    assert.ok((ax === cx) !== (ay === cy));
  }
  assert.equal(MI.NEXT.flat().length, 64); // 32 joins
  assert.deepEqual(MI.NEXT[0].sort((a, b) => a - b), [1, 9]); // a corner
  assert.deepEqual(MI.NEXT[4].sort((a, b) => a - b), [1, 3, 5, 7]); // the middle of a side of the middle square
});

test('mills: pieces are placed in turn, and a mill takes a piece that stands outside a mill', () => {
  const s = MI.newGame();
  assert.deepEqual(MI.options(s), { need: 'place', at: [...Array(24).keys()], moves: [], fly: false });
  assert.deepEqual(MI.place(s, 0, 0), { mill: false });
  assert.equal(MI.place(s, 0, 1), null); // not their turn
  assert.equal(MI.place(s, 1, 0), null); // taken
  for (const at of [-1, 24, 2.5, '3', null, undefined, {}]) assert.equal(MI.place(s, 1, at), null, String(at));
  assert.equal(MI.move(s, 1, 0, 1), null); // nobody slides while they hold pieces
  MI.place(s, 1, 3);
  MI.place(s, 0, 1);
  MI.place(s, 1, 4);
  assert.deepEqual(MI.place(s, 0, 2), { mill: true }); // 0, 1, 2: the top line
  assert.deepEqual(s.mill, [[0, 1, 2]]);
  assert.equal(s.turn, 0);
  assert.deepEqual(MI.options(s), { need: 'take', at: [3, 4], moves: [], fly: false });
  assert.equal(MI.place(s, 0, 5), null); // the capture comes first
  assert.equal(MI.take(s, 1, 0), null); // not their mill
  assert.equal(MI.take(s, 0, 5), null); // nothing stands there
  assert.equal(MI.take(s, 0, 0), null); // their own piece
  assert.deepEqual(MI.take(s, 0, 4), { taken: 4 });
  assert.equal(s.cells[4], null);
  assert.equal(s.turn, 1);
  assert.deepEqual(s.hand, [6, 7]);
  assert.deepEqual(MI.count(s.cells), [3, 1]);
  assert.equal(MI.take(s, 1, 0), null); // no capture is owed

  // A piece in a mill is safe while a piece stands outside one.
  assert.deepEqual(MI.takable(mills([0, 1, 2, 9], [3, 4, 5, 22]).cells, 0), [22]);
  assert.deepEqual(MI.takable(mills([0, 1, 2, 9], [3, 4, 5]).cells, 0), [3, 4, 5]);

  // One piece can close two mills at once. It still takes one piece.
  const two = mills([1, 2, 9, 21], [3, 4, 13, 19], 0);
  two.hand = [1, 1];
  assert.deepEqual(MI.place(two, 0, 0), { mill: true });
  assert.equal(two.mill.length, 2);
  assert.ok(MI.take(two, 0, 3));
  assert.equal(two.turn, 1);
});

test('mills: pieces slide along a line to a free neighbour, and fly when three are left', () => {
  const s = mills([0, 4, 10, 22], [1, 9, 13, 20]);
  const o = MI.options(s);
  assert.deepEqual([o.need, o.at, o.fly], ['move', [], false]);
  assert.deepEqual(o.moves.map(([from, to]) => [from, [...to].sort((a, b) => a - b)]), [[4, [3, 5, 7]], [10, [3, 11, 18]], [22, [19, 21, 23]]]); // the corner piece is shut in
  assert.equal(MI.move(s, 0, 0, 1), null); // taken
  assert.equal(MI.move(s, 0, 4, 6), null); // not along a line
  assert.equal(MI.move(s, 0, 4, 16), null); // too far
  assert.equal(MI.move(s, 0, 1, 2), null); // not their piece
  assert.equal(MI.move(s, 1, 1, 2), null); // not their turn
  assert.equal(MI.move(s, 0, 4, '5'), null);
  assert.equal(MI.place(s, 0, 2), null); // nothing left in hand
  assert.deepEqual(MI.move(s, 0, 4, 5), { mill: false });
  assert.equal(s.cells[4], null);
  assert.equal(s.cells[5], 0);
  assert.equal(s.quiet, 1);

  const fly = mills([0, 4, 10], [1, 9, 13, 20]);
  assert.equal(MI.options(fly).fly, true);
  assert.deepEqual(MI.move(fly, 0, 0, 23), { mill: false }); // from a corner that is shut in to the far corner
  assert.equal(MI.options(fly).fly, false); // the other player has four
  assert.equal(MI.move(fly, 1, 1, 23), null);
  assert.equal(MI.move(fly, 1, 1, 22), null);
  assert.ok(MI.move(fly, 1, 1, 2));

  // A mill may be opened and closed again: each closing takes a piece.
  const run = mills([0, 1, 14, 22], [3, 4, 16, 19]);
  assert.deepEqual(MI.move(run, 0, 14, 2), { mill: true });
  assert.equal(run.quiet, 0);
  assert.ok(MI.take(run, 0, 16));
});

test('mills: two pieces left or no move loses, fifty quiet moves are a draw, and a skip loses the capture', () => {
  const few = mills([0, 1, 14, 22], [3, 4, 19]);
  MI.move(few, 0, 14, 2);
  MI.take(few, 0, 19);
  assert.deepEqual([few.over, few.winner, few.why], [true, 0, 'few']);
  assert.equal(MI.move(few, 1, 3, 10), null); // the game is over

  const stuck = mills([1, 9, 14, 22, 4], [0, 2, 21, 23]); // four corners, each shut in
  assert.deepEqual(MI.move(stuck, 0, 4, 3), { mill: false });
  assert.deepEqual([stuck.over, stuck.winner, stuck.why], [true, 0, 'stuck']);

  const quiet = mills([0, 3, 6, 21], [2, 5, 8, 23], 0, { quiet: 6 });
  for (const [who, from, to] of [[0, 0, 1], [1, 2, 14], [0, 1, 0], [1, 14, 2], [0, 0, 1]]) assert.ok(MI.move(quiet, who, from, to));
  assert.equal(quiet.over, false);
  assert.ok(MI.move(quiet, 1, 2, 14));
  assert.deepEqual([quiet.over, quiet.winner, quiet.why], [true, null, 'quiet']);
  assert.equal(MI.newGame().quietLimit, 50);

  const skip = mills([0, 1, 14, 22], [3, 4, 16, 19]);
  MI.move(skip, 0, 14, 2);
  assert.equal(skip.take, true);
  MI.pass(skip);
  assert.deepEqual([skip.take, skip.turn, skip.mill], [false, 1, null]);
  assert.equal(MI.take(skip, 0, 16), null);
  assert.equal(MI.count(skip.cells)[1], 4);
  MI.pass(skip);
  assert.equal(skip.turn, 0);
});

// Random legal play to the end. Returns the number of moves it took.
function playMills(s, rnd) {
  let steps = 0;
  while (!s.over) {
    const who = s.turn, o = MI.options(s);
    if (o.need === 'move') {
      assert.ok(o.moves.length, 'the player to move can move');
      const [from, to] = pickOne(o.moves, rnd);
      assert.ok(MI.move(s, who, from, pickOne(to, rnd)));
    } else {
      assert.ok(o.at.length);
      assert.ok((o.need === 'take' ? MI.take : MI.place)(s, who, pickOne(o.at, rnd)));
    }
    const on = MI.count(s.cells);
    assert.ok(on[0] + s.hand[0] <= 9 && on[1] + s.hand[1] <= 9);
    assert.ok(++steps < 5000, 'the game ends');
  }
  return steps;
}

test('mills: whole games of random play end, the long game and the short one', () => {
  const ends = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const s = MI.newGame();
    playMills(s, seeded(seed));
    ends.add(s.why);
    assert.equal(s.winner == null, s.why === 'quiet');
    if (s.why === 'few') assert.equal(MI.count(s.cells)[1 - s.winner], 2);
  }
  assert.ok(ends.has('few'), `some games are won by mills (${[...ends]})`);

  for (let seed = 1; seed <= 30; seed++) { // the short game: four pieces each, and 24 moves in all
    const s = MI.newGame({ pieces: 4, limit: 24 });
    playMills(s, seeded(seed));
    assert.ok(s.moves <= 24);
    if (s.why === 'limit') {
      const [a, b] = MI.count(s.cells);
      assert.equal(s.winner, a === b ? null : a > b ? 0 : 1);
    }
  }
});
