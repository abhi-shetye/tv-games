// Batch I of version 9: Tag, Thin Ice and Paint the Floor. Run with: node --test test/v9-i.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as TG from '../games/tag/rules.js';
import * as TI from '../games/thin-ice/rules.js';
import * as PF from '../games/paint-the-floor/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');

// A whole game as rounds() in kit/stage.js plays it: so many rounds, points for each, and the totals rank it.
// round(k) plays round k to its end and returns its order.
function wholeGame(n, rounds, round) {
  const totals = new Map(Array.from({ length: n }, (_, who) => [who, 0]));
  for (let k = 1; k <= rounds; k++) {
    const order = round(k);
    everyone(order, n);
    addPoints(totals, order);
  }
  everyone(rankBy([...totals]), n);
  assert.ok([...totals.values()].every((pts) => pts >= rounds && pts <= rounds * n), 'everyone scores in every round');
}

// One round with every stick pushed a new random way three times a second. over(s, rnd) steps the game once and
// returns the order when the round is done. It must end by itself within `limit` seconds.
function randomRound(s, n, rnd, limit, stick, over) {
  for (let k = 0; k < limit * 60; k++) {
    if (k % 20 === 0) for (let who = 0; who < n; who++) stick(s, who, rnd() * 2 - 1, rnd() * 2 - 1);
    const order = over(s, rnd);
    if (order) return order;
  }
  return assert.fail(`the round did not end by itself in ${limit} s`);
}

// ---------- Tag ----------

// Stand two players of a round side by side, so that they touch.
const meet = (s, a, b) => Object.assign(s.b[b], { x: s.b[a].x + s.b[a].r + s.b[b].r, y: s.b[a].y });
const tagStep = (s, rnd) => TG.step(s, DT, rnd).order;

test('tag: the stick refuses bad values, and the jobs go round', () => {
  const s = TG.newRound(4, 'catch', [2], false, seeded(1));
  assert.equal(TG.stick(s, 9, 0, 0), false, 'no such player');
  assert.equal(TG.stick(s, 0, 'left', 0), false);
  assert.equal(TG.stick(s, 0, NaN, 1), false);
  assert.equal(TG.stick(s, 0, 30, 0), true);
  assert.equal(s.b[0].sx, 1, 'a push past full tilt is full tilt');
  for (const n of [3, 4, 9, 16]) {
    const cast = TG.cast(n, seeded(n)), all = [...cast.coal, ...cast.catch, ...cast.freeze];
    assert.equal(new Set(all).size, all.length, 'nobody is "it" twice');
    assert.ok(all.every((who) => who >= 0 && who < n));
    assert.deepEqual([cast.coal.length, cast.catch.length, cast.freeze.length], [1, n >= 9 ? 2 : 1, Math.max(1, Math.round(n / 4))]);
    assert.ok(TG.radiusFor(n) >= 0.3, 'a piece can be read from the sofa');
  }
});

test('tag, Hot Coal: a touch passes the coal, not straight back, and whoever holds it when it burns out is out', () => {
  const rnd = seeded(2), s = TG.newRound(3, 'coal', [0], false, rnd);
  assert.equal(s.holder, 0);
  meet(s, 0, 1);
  let ev = TG.step(s, DT, rnd);
  assert.deepEqual(ev.passed, [0, 1]);
  assert.ok(s.holder === 1 && s.b[1].it && !s.b[0].it);
  meet(s, 1, 0);
  ev = TG.step(s, DT, rnd);
  assert.equal(ev.passed, null, 'not straight back');
  for (let t = 0; t < TG.BACK; t += DT) { meet(s, 1, 0); ev = TG.step(s, DT, rnd); if (ev.passed) break; }
  assert.deepEqual(ev.passed, [1, 0], 'after a moment it can go back');
  s.b.forEach((b, who) => Object.assign(b, { x: 2 + who * 5, y: 4 })); // apart: nobody passes it now
  while (ev.burned === null) ev = TG.step(s, DT, rnd);
  assert.equal(ev.burned, 0);
  assert.ok(Math.abs(s.t - TG.FUSE) < 0.05, 'the first coal burns 12 seconds');
  assert.ok(s.b[0].out && s.holder > 0 && s.b[s.holder].it, 'someone else has a new coal');
  assert.ok(s.full < TG.FUSE, 'and it is shorter');
  assert.equal(ev.order, null);
  const second = s.holder;
  do ev = TG.step(s, DT, rnd); while (!ev.order);
  assert.deepEqual(ev.order, [[3 - second], [second], [0]], 'the last one in wins, then the others, last out first');
});

test('tag, Catch: everyone caught becomes a catcher, and the last one free wins', () => {
  const rnd = seeded(3), s = TG.newRound(4, 'catch', [0], false, rnd);
  s.b.forEach((b, who) => Object.assign(b, { x: 1 + who * 4.5, y: 4 }));
  meet(s, 0, 1);
  let ev = TG.step(s, DT, rnd);
  assert.deepEqual(ev.caught, [[0, 1]]);
  assert.ok(s.b[1].it, 'the caught one catches now');
  assert.equal(ev.order, null);
  meet(s, 1, 2); // the new catcher catches the next
  ev = TG.step(s, DT, rnd);
  assert.deepEqual(ev.caught, [[1, 2]]);
  assert.deepEqual(ev.order, [[3], [1], [0], [2]], 'the last one free, then the catchers: of two with a catch each, the one caught later');

  const late = TG.newRound(5, 'catch', [4], false, rnd);
  late.b.forEach((b, who) => Object.assign(b, { x: 1 + who * 3.4, y: 4 }));
  do ev = TG.step(late, DT, rnd); while (!ev.order);
  assert.ok(Math.abs(late.t - TG.LIMIT.catch) < 0.05, 'the limit ends it');
  assert.deepEqual(ev.order, [[0, 1, 2, 3], [4]], 'everyone still free shares the round');
});

test('tag, Freeze: a touch freezes, a free runner thaws after a moment, and the clock is on the runners\' side', () => {
  const rnd = seeded(4), s = TG.newRound(4, 'freeze', [0], false, rnd);
  const spread = () => s.b.forEach((b, who) => Object.assign(b, { x: 1 + who * 4.5, y: 4 }));
  spread();
  meet(s, 0, 1);
  let ev = TG.step(s, DT, rnd);
  assert.deepEqual(ev.frozen, [[0, 1]]);
  spread();
  const [x, y] = [s.b[1].x, s.b[1].y];
  TG.stick(s, 1, 1, 0);
  meet(s, 1, 2);
  ev = TG.step(s, DT, rnd);
  assert.deepEqual([s.b[1].x, s.b[1].y], [x, y], 'a frozen runner does not move, and is not pushed');
  assert.deepEqual(ev.thawed, [], 'not thawed at once');
  for (let t = 0; t < TG.HOLD; t += DT) { meet(s, 1, 2); ev = TG.step(s, DT, rnd); if (ev.thawed.length) break; }
  assert.deepEqual(ev.thawed, [[2, 1]]);
  meet(s, 0, 1);
  ev = TG.step(s, DT, rnd);
  assert.deepEqual(ev.frozen, [], 'safe for a moment after a thaw');
  for (const who of [1, 2, 3]) { // now the catcher gets them all, one after the other
    assert.equal(ev.order, null);
    spread();
    do { meet(s, 0, who); ev = TG.step(s, DT, rnd); } while (!s.b[who].frozen);
  }
  assert.deepEqual(ev.order, [[0], [1, 2, 3]], 'everyone frozen: the catchers win');

  const late = TG.newRound(4, 'freeze', [3], false, rnd);
  late.b.forEach((b, who) => Object.assign(b, { x: 1 + who * 4.5, y: 4 }));
  do ev = TG.step(late, DT, rnd); while (!ev.order);
  assert.ok(Math.abs(late.t - TG.LIMIT.freeze) < 0.05);
  assert.deepEqual(ev.order, [[0, 1, 2], [3]], 'time up: the runners win');
});

test('tag: whole games with random sticks end by themselves, for 3 and for 16 players, and the quick round within 10 seconds', () => {
  for (const [n, seed] of [[3, 5], [4, 6], [9, 7], [16, 8]]) {
    const rnd = seeded(seed), cast = TG.cast(n, rnd);
    wholeGame(n, TG.KINDS.length, (k) => {
      const kind = TG.KINDS[k - 1], s = TG.newRound(n, kind, cast[kind], false, rnd);
      const order = randomRound(s, n, rnd, 130, TG.stick, tagStep);
      assert.ok(s.b.every((b) => b.x >= b.r - 1e-9 && b.x <= TG.W - b.r + 1e-9 && b.y >= b.r - 1e-9 && b.y <= TG.H - b.r + 1e-9), 'everyone stays on the floor');
      return order;
    });
    wholeGame(n, 1, () => randomRound(TG.newRound(n, 'coal', cast.coal, true, rnd), n, rnd, 10, TG.stick, tagStep));
    wholeGame(n, 1, () => randomRound(TG.newRound(n, 'coal', cast.coal, true, rnd), n, rnd, 10, () => {}, tagStep)); // nobody touches a phone
  }
});

// ---------- Thin Ice ----------

const iceStep = (s, rnd) => TI.step(s, DT, rnd).order;
const tile = (c, r) => TI.tileAt(c + 0.5, r + 0.5);
// Put a player in the middle of a tile, at rest.
const stand = (s, who, c, r) => Object.assign(s.b[who], { x: c + 0.5, y: r + 0.5, vx: 0, vy: 0 });

test('thin ice: the stick and the leap refuse bad values', () => {
  for (let n = 2; n <= 10; n++) {
    const s = TI.newRound(n, false, seeded(n));
    assert.equal(new Set(s.b.map((b) => TI.tileAt(b.x, b.y))).size, n, 'everyone starts on a tile of their own');
    assert.ok(TI.radiusFor(n) >= 0.3, 'a piece can be read from the sofa');
  }
  const rnd = seeded(1), s = TI.newRound(3, false, rnd);
  assert.equal(TI.stick(s, 7, 0, 0), false, 'no such player');
  assert.equal(TI.stick(s, 2, null, 0), false);
  assert.equal(TI.stick(s, 2, 0, 'up'), false);
  assert.equal(TI.stick(s, 2, 0, -3), true);
  assert.equal(s.b[2].sy, -1, 'a push past full tilt is full tilt');
  assert.equal(TI.leap(s, 7), false, 'no such player');
  assert.equal(TI.leap(s, 0), true);
  assert.equal(TI.leap(s, 0), false, 'not while in the air');
  while (s.b[0].air > 0) TI.step(s, DT, rnd);
  assert.equal(TI.leap(s, 0), false, 'not so soon after the last leap');
  while (s.t < TI.LEAP_WAIT + DT) TI.step(s, DT, rnd);
  assert.equal(TI.leap(s, 0), true, 'after the wait');
  s.b[1].dry = false;
  assert.equal(TI.leap(s, 1), false, 'not when out');
});

test('thin ice: a tile cracks under a piece and falls 0.9 s later, and the last one dry wins', () => {
  const rnd = seeded(2), s = TI.newRound(2, false, rnd);
  stand(s, 0, 3, 4);
  stand(s, 1, 12, 4);
  let ev = TI.step(s, DT, rnd);
  while (s.t < TI.GRACE - 2 * DT) { ev = TI.step(s, DT, rnd); assert.equal(s.ice[tile(3, 4)], 0, 'nothing cracks in the first second'); }
  while (!ev.cracked) ev = TI.step(s, DT, rnd);
  const at = s.t;
  assert.ok(Math.abs(at - TI.GRACE) < 0.05);
  assert.ok(s.ice[tile(3, 4)] > 0 && s.ice[tile(12, 4)] > 0 && s.ice[tile(4, 4)] === 0, 'the tiles under the pieces, and no other');
  while (!ev.fell.length) { assert.equal(ev.order, null); ev = TI.step(s, DT, rnd); }
  assert.ok(Math.abs(s.t - at - TI.FALL) < 0.05, 'it falls 0.9 s after the crack');
  assert.equal(s.ice[tile(3, 4)], TI.GONE);
  assert.deepEqual(ev.fell, [0, 1]);
  assert.deepEqual(ev.order, [[0, 1]], 'two who fall in at the same moment share the round');

  const three = TI.newRound(3, false, rnd);
  three.b.forEach((_, who) => stand(three, who, 2 + who * 5, 4));
  three.ice[tile(2, 4)] = TI.GONE;
  ev = TI.step(three, DT, rnd);
  assert.deepEqual(ev.fell, [0], 'open water under a piece: it falls in');
  assert.ok(!three.b[0].dry);
  assert.equal(ev.order, null, 'two are still dry');
  three.ice[tile(7, 4)] = TI.GONE;
  ev = TI.step(three, DT, rnd);
  assert.deepEqual(ev.order, [[2], [1], [0]], 'the last one dry, then the others, last in first');
});

test('thin ice: a leap goes two tiles, clears a hole and cracks only the tile it lands on', () => {
  const rnd = seeded(3);
  // Player 0 leaps to the right from tile (3, 4), over tile (4, 4) and on to tile (5, 4).
  const jump = (over, onto) => {
    const s = TI.newRound(2, false, rnd);
    s.t = 5; // past the first second
    stand(s, 0, 3, 4);
    stand(s, 1, 12, 7);
    s.ice[tile(4, 4)] = over;
    s.ice[tile(5, 4)] = onto;
    TI.stick(s, 0, 1, 0);
    assert.equal(TI.leap(s, 0), true);
    TI.stick(s, 0, 0, 0);
    const fell = [];
    do fell.push(...TI.step(s, DT, rnd).fell); while (s.b[0].air > 0);
    assert.ok(Math.abs(s.b[0].x - 5.5) < 0.1 && Math.abs(s.b[0].y - 4.5) < 1e-9, 'two tiles on, in a straight line');
    assert.ok(Math.abs(s.t - 5 - TI.LEAP_TIME) < 0.05);
    return { s, fell };
  };
  let { s, fell } = jump(0, 0);
  assert.equal(s.ice[tile(4, 4)], 0, 'the tile under the leap is whole');
  assert.ok(s.ice[tile(5, 4)] > 0, 'the tile it lands on cracks');
  assert.deepEqual(fell, []);
  ({ s, fell } = jump(TI.GONE, 0));
  assert.deepEqual(fell, [], 'over the hole');
  assert.ok(s.b[0].dry);
  ({ s, fell } = jump(0, TI.GONE));
  assert.deepEqual(fell, [0], 'a leap into open water');
  const edge = TI.newRound(2, false, rnd);
  stand(edge, 0, 15, 4);
  TI.stick(edge, 0, 1, 0);
  TI.leap(edge, 0);
  while (edge.b[0].air > 0) TI.step(edge, DT, rnd);
  assert.ok(edge.b[0].x <= TI.COLS - edge.b[0].r + 1e-9, 'a leap stays on the floor');
});

test('thin ice: after 25 s the edge goes by itself, from the outside in, until nothing is left', () => {
  const rnd = seeded(4), s = TI.newRound(2, false, rnd);
  const ring = (k) => Math.min(k % TI.COLS, Math.floor(k / TI.COLS), TI.COLS - 1 - (k % TI.COLS), TI.ROWS - 1 - Math.floor(k / TI.COLS));
  const touched = () => s.ice.flatMap((v, k) => (v ? [k] : []));
  let melted = 0;
  const until = (t) => { while (s.t < t) melted += TI.step(s, DT, rnd).melt ? 1 : 0; };
  until(TI.MELT_AT - 0.1);
  assert.equal(touched().length, 2, 'until then only the tiles the two stood on have gone');
  assert.equal(melted, 0);
  until(TI.MELT_AT + 5);
  assert.equal(melted, 1, 'the start of it is told once');
  const gone = touched();
  assert.ok(gone.length >= 2 + 5 / TI.MELT_EVERY - 2 && gone.length <= 2 + 5 / TI.MELT_EVERY + 2, 'one tile every quarter of a second');
  assert.ok(gone.filter((k) => ring(k) > 0).length <= 2, 'the outside ring first');
  until(TI.MELT_AT + TI.COLS * TI.ROWS * TI.MELT_EVERY + TI.FALL + 0.1);
  assert.ok(s.ice.every((v) => v === TI.GONE), 'in the end no tile is left, so every round ends');
});

test('thin ice: whole games with random sticks and leaps end by themselves, for 2 and for 10 players, and the quick round within 10 seconds', () => {
  for (const [n, seed] of [[2, 5], [5, 6], [10, 7]]) {
    const rnd = seeded(seed);
    const hands = (s, who, x, y) => { TI.stick(s, who, x, y); if (rnd() < 0.3) TI.leap(s, who); };
    const play = (quick, limit, stick) => {
      const s = TI.newRound(n, quick, rnd), order = randomRound(s, n, rnd, limit, stick, iceStep);
      assert.ok(s.b.every((b) => b.x >= b.r - 1e-9 && b.x <= TI.COLS - b.r + 1e-9 && b.y >= b.r - 1e-9 && b.y <= TI.ROWS - b.r + 1e-9), 'everyone stays on the floor');
      return order;
    };
    wholeGame(n, 3, () => play(false, 70, hands));
    wholeGame(n, 1, () => play(true, 10, hands));
    wholeGame(n, 1, () => play(true, 10, () => {})); // nobody touches a phone
  }
});

// ---------- Paint the Floor ----------

const ALL = PF.COLS * PF.ROWS;
// The counts must always agree with the tiles themselves.
function counted(s) {
  const real = s.count.map((_, mark) => s.tiles.filter((v) => v === mark).length);
  assert.deepEqual(s.count, real, 'the counts are the tiles');
  assert.ok(s.tiles.every((v) => v >= -1 && v < s.count.length));
}
// Put a player somewhere, at rest.
const put = (s, who, x, y) => Object.assign(s.b[who], { x, y, vx: 0, vy: 0 });
// One whole game with random sticks: it must end at its limit. Returns the order.
function paintGame(n, sides, quick, rnd, stick = PF.stick) {
  const s = PF.newRound(n, sides, quick, rnd), limit = quick ? PF.LIMIT_QUICK : PF.LIMIT;
  const order = randomRound(s, n, rnd, limit + 1, stick, (st) => (PF.step(st, DT, rnd).over ? PF.order(st) : null));
  assert.ok(Math.abs(s.t - limit) < 0.05, 'the clock ends it');
  counted(s);
  assert.ok(s.b.every((b) => b.x >= b.r - 1e-9 && b.x <= PF.W - b.r + 1e-9 && b.y >= b.r - 1e-9 && b.y <= PF.H - b.r + 1e-9), 'everyone stays on the floor');
  return { s, order };
}

test('paint the floor: the stick refuses bad values, and the tiles under a roller take its mark', () => {
  const rnd = seeded(1), s = PF.newRound(2, null, false, rnd);
  assert.equal(PF.stick(s, 5, 0, 0), false, 'no such player');
  assert.equal(PF.stick(s, 0, undefined, 0), false);
  assert.equal(PF.stick(s, 0, [1], {}), false);
  assert.equal(PF.stick(s, 0, -8, 0), true);
  assert.equal(s.b[0].sx, -1, 'a push past full tilt is full tilt');
  PF.stick(s, 0, 0, 0);
  put(s, 0, 4, 4);
  put(s, 1, 12, 4);
  PF.step(s, DT, rnd);
  counted(s);
  assert.equal(s.count[0], s.count[1]);
  assert.ok(s.count[0] >= 2 && s.count[0] <= 9, 'a roller covers a few tiles');
  s.tiles.forEach((v, k) => { // exactly the tiles whose middle is in reach
    const x = (k % PF.COLS + 0.5) * PF.TILE, y = (Math.floor(k / PF.COLS) + 0.5) * PF.TILE;
    assert.equal(v, Math.hypot(x - 4, y - 4) <= PF.ROLLER ? 0 : Math.hypot(x - 12, y - 4) <= PF.ROLLER ? 1 : -1);
  });
  const mine = s.count[0];
  put(s, 1, 4, 4); // the other player rolls over the same tiles: they change hands
  put(s, 0, 12, 7);
  PF.step(s, DT, rnd);
  counted(s);
  assert.equal(s.tiles[PF.COLS * 8 + 8], 1, 'the tile at (4, 4) is the second player\'s now');
  assert.ok(s.count[1] >= mine + 1 && s.count[0] === mine, 'one lost a patch and painted a new one');
});

test('paint the floor: a pickup lands at 4 s and then every 8 s; wide roller, speed and bucket do what they say', () => {
  const rnd = seeded(2), s = PF.newRound(2, null, false, rnd), landed = [];
  put(s, 0, 0.5, 0.5); // both in corners, where no pickup lands
  put(s, 1, 15.5, 8.5);
  while (s.t < 30) { const ev = PF.step(s, DT, rnd); if (ev.landed) { landed.push(Math.round(s.t)); assert.ok(PF.PICKUPS.includes(ev.landed)); } }
  assert.deepEqual(landed, [4, 12, 20, 28]);
  assert.equal(s.down.length, 3, 'at most three lie on the floor');
  assert.ok(s.down.every((p) => p.x >= 1.5 && p.x <= PF.W - 1.5 && p.y >= 1.5 && p.y <= PF.H - 1.5));

  const drop = (kind) => { // a fresh game with one pickup, and player 0 on it
    const g = PF.newRound(2, null, false, rnd);
    put(g, 0, 5, 4.5);
    put(g, 1, 15, 1);
    g.down.push({ x: 5, y: 4.5, r: PF.PICKUP, kind });
    const ev = PF.step(g, DT, rnd);
    assert.deepEqual(ev.took, [[0, kind, 5, 4.5]]);
    assert.equal(g.down.length, 0);
    assert.equal(g.b[0].got, 1);
    counted(g);
    return g;
  };
  let g = drop('wide');
  assert.equal(PF.reachOf(g.b[0]), PF.ROLLER * PF.WIDE);
  assert.ok(g.count[0] > g.count[1] * 3, 'twice as far each way is about four times the tiles');
  while (g.t < PF.LAST + 0.1) PF.step(g, DT, rnd);
  assert.equal(PF.reachOf(g.b[0]), PF.ROLLER, 'for 5 seconds');

  g = drop('fast');
  put(g, 0, 3, 3);
  put(g, 1, 3, 6);
  PF.stick(g, 0, 1, 0);
  PF.stick(g, 1, 1, 0);
  for (let k = 0; k < 60; k++) PF.step(g, DT, rnd);
  const ratio = (g.b[0].x - 3) / (g.b[1].x - 3);
  assert.ok(Math.abs(ratio - PF.FAST) < 0.02, 'speed is half as fast again');
  while (g.t < PF.LAST + 0.5) PF.step(g, DT, rnd);
  assert.ok(Math.abs(g.b[0].vx - g.b[1].vx) < 1e-6, 'for 5 seconds');

  g = drop('bucket');
  g.tiles.forEach((v, k) => {
    const x = (k % PF.COLS + 0.5) * PF.TILE, y = (Math.floor(k / PF.COLS) + 0.5) * PF.TILE;
    if (Math.hypot(x - 5, y - 4.5) <= PF.SPLASH) assert.equal(v, 0, 'every tile in the splash');
  });
  assert.ok(g.count[0] > 70, 'a splash of radius 2.5 is about 78 tiles');
});

test('paint the floor: most tiles wins, the same number shares, and in teams the tiles count for the team', () => {
  const rnd = seeded(3), s = PF.newRound(4, null, false, rnd);
  s.count = [30, 80, 30, 5];
  assert.deepEqual(PF.order(s), [[1], [0, 2], [3]]);

  const sides = [0, 1, 1, 1], t = PF.newRound(4, sides, false, rnd);
  assert.equal(t.count.length, 2);
  assert.ok(t.b[0].x < PF.W / 2 && t.b.slice(1).every((b) => b.x > PF.W / 2), 'cream starts on the left, red on the right');
  assert.equal(new Set(t.b.map((b) => `${b.x},${b.y}`)).size, 4);
  assert.ok(t.b[0].reach > PF.ROLLER * 2 && t.b[0].reach < PF.ROLLER * 3, 'one against three: a roller nearly three times as wide');
  assert.equal(t.b[1].reach, PF.ROLLER, 'the bigger team has the plain roller');
  assert.equal(PF.newRound(8, [0, 1, 1, 1, 1, 1, 1, 1], false, rnd).b[0].reach, PF.ROLLER * PF.UNEVEN, 'and never more than three times');
  assert.equal(PF.newRound(4, [0, 1, 0, 1], false, rnd).b[0].reach, PF.ROLLER, 'level teams: the plain roller');
  assert.ok(PF.widerFor(2, 3) > 1 && PF.widerFor(2, 3) < PF.widerFor(1, 2) && PF.widerFor(3, 2) === 1, 'the more outnumbered, the wider');
  put(t, 0, 3, 3);
  put(t, 1, 12, 2);
  put(t, 2, 12, 5);
  put(t, 3, 12, 8);
  PF.step(t, DT, rnd);
  counted(t);
  assert.ok(t.count[0] > 0 && t.count[1] > 0);
  assert.ok(t.tiles.every((v) => v <= 1), 'a tile carries a team, not a player');
  t.count = [10, 9];
  assert.deepEqual(PF.order(t), [[0], [1, 2, 3]]);
  t.count = [9, 10];
  assert.deepEqual(PF.order(t), [[1, 2, 3], [0]]);
  t.count = [9, 9];
  assert.deepEqual(PF.order(t), [[0, 1, 2, 3]], 'level: everyone shares');
});

test('paint the floor: whole games with random sticks end by themselves, for 2 and for 8 players and for uneven teams', () => {
  for (const [n, sides, seed] of [[2, null, 4], [5, null, 5], [8, null, 6], [2, [0, 1], 7], [4, [0, 1, 1, 1], 8], [8, [1, 0, 1, 1, 1, 1, 1, 0], 9], [6, [0, 0, 0, 0, 0, 1], 10]]) {
    const rnd = seeded(seed);
    wholeGame(n, 1, () => {
      const { s, order } = paintGame(n, sides, false, rnd);
      assert.ok(s.count.reduce((a, b) => a + b) > ALL / 5 && s.count.reduce((a, b) => a + b) <= ALL, 'a good part of the floor is painted');
      assert.ok(s.b.some((b) => b.got > 0) || s.down.length > 0, 'pickups landed');
      if (sides) assert.ok(order.length <= 2 && order.every((group) => new Set(group.map((who) => sides[who])).size === 1 || order.length === 1), 'a team stays together');
      return order;
    });
    wholeGame(n, 1, () => paintGame(n, sides, true, rnd).order); // the quick game: 8 seconds
    wholeGame(n, 1, () => paintGame(n, sides, true, rnd, () => {}).order); // nobody touches a phone
  }
});
