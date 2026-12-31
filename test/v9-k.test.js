// Rule tests for batch K of version 9: Kite Fight, Tin Can Alley and Mini Golf. Run: node --test test/v9-k.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as KF from '../games/kite-fight/rules.js';
import * as TC from '../games/tin-can-alley/rules.js';
import * as MG from '../games/mini-golf/rules.js';
import { HOLES } from '../games/mini-golf/holes.js';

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

// ---------- Kite Fight ----------

test('kite fight: the stick refuses anything that is not two numbers', () => {
  const s = KF.newRound(2, 60, seeded());
  for (const bad of [[NaN, 0], [0, Infinity], ['1', 0], [undefined, 1], [null, null]]) assert.equal(KF.fly(s, 0, ...bad), false);
  assert.equal(KF.fly(s, 2, 1, 0), false, 'no such kite');
  assert.equal(KF.fly(s, -1, 1, 0), false);
  assert.equal(KF.fly(s, 0, 30, 0), true);
  assert.equal(s.kites[0].sx, 1, 'a push past full tilt is full tilt');
});

test('kite fight: across a string, the faster kite cuts the slower one; strings that do not cross are safe', () => {
  const s = KF.newRound(2, 60, seeded()), [a, b] = s.kites; // a's flyer stands at x = 4, b's at x = 12
  KF.fly(s, 0, 1, 0); // a flies to the right, well clear of b's string: nothing is sawn
  for (let k = 0; k < 30; k++) assert.deepEqual(KF.step(s, DT, seeded()).cut, []);
  assert.equal(b.wear, 0);
  assert.equal(s.sparks.length, 0);

  Object.assign(a, { x: 10, y: 5 }); Object.assign(b, { x: 4, y: 3 }); // now the strings cross, and b hangs still
  let out = KF.step(s, DT, seeded());
  assert.deepEqual(out.frayed, [1], 'the phone of the kite being sawn hears of it once');
  assert.equal(s.sparks.length, 1);
  assert.deepEqual([s.sparks[0].on, s.sparks[0].by], [1, 0]);
  const sawn = b.wear;
  KF.fly(s, 0, 0, 0); Object.assign(a, { vx: 0, vy: 0 });
  for (let k = 0; k < 30; k++) KF.step(s, DT, seeded()); // a stops too: no kite is faster, and the string mends
  assert.ok(sawn > 0 && b.wear < sawn, 'a string left alone mends');
  assert.equal(b.up, true);

  KF.fly(s, 0, 0, -1); // a climbs: still across b's string, and faster
  let steps = 0;
  do { out = KF.step(s, DT, seeded()); steps++; } while (!out.done && steps < 120);
  assert.ok(steps * DT > KF.CUT * 0.9 && steps * DT < KF.CUT + 0.5, `about ${KF.CUT} s of sawing cuts the string (${(steps * DT).toFixed(2)} s)`);
  assert.deepEqual(out.cut, [{ who: 1, by: 0 }]);
  assert.equal(b.up, false);
  assert.deepEqual(out.done, [[0], [1]], 'the last kite flying wins');
  const y = b.y;
  KF.step(s, DT, seeded());
  assert.ok(b.y < y, 'a cut kite drifts up and away');
});

test('kite fight: a gust shows its way, then pushes every kite; nobody moving means the kites share the round', () => {
  const rnd = seeded(5), s = KF.newRound(4, 8, rnd), from = s.kites.map((k) => k.x), seen = [];
  let out;
  do { out = KF.step(s, DT, rnd); if (out.gust) seen.push([out.gust, s.t, s.gust.dx]); } while (!out.done && s.t < 20);
  assert.deepEqual(seen.map(([state]) => state), [1, 2]);
  assert.ok(seen[1][1] - seen[0][1] > 0.9, 'the way is shown a second before it blows');
  s.kites.forEach((k, who) => assert.equal(Math.sign(k.x - from[who]), Math.sign(seen[1][2]), 'the gust pushed every kite its way'));
  assert.ok(s.t >= 8 && s.t < 8 + 2 * DT, 'the time limit ends the round');
  assert.deepEqual(out.done, [[0, 1, 2, 3]]);
});

test('kite fight: whole games with random sticks end by themselves, for 2 and for 8 players', () => {
  for (const n of [2, 3, 8]) {
    const rnd = seeded(n);
    wholeGame(n, 3, () => {
      const s = KF.newRound(n, 60, rnd);
      for (;;) {
        for (let who = 0; who < n; who++) if (rnd() < 0.05) KF.fly(s, who, rnd() * 2 - 1, rnd() * 2 - 1);
        const { done } = KF.step(s, DT, rnd);
        assert.ok(s.kites.every((k) => Number.isFinite(k.x) && Number.isFinite(k.y) && (!k.up || (k.x >= 0 && k.x <= KF.W && k.y >= 0 && k.y < KF.GROUND))), 'every flying kite is in the sky');
        if (done) { assert.ok(s.t <= 60 + DT); return done; }
      }
    });
  }
});

// ---------- Tin Can Alley ----------

// Stand a thing on a place now, and point a crosshair at its middle.
const stand = (s, place, kind, life = 2) => { const thing = { place, kind, from: s.t, until: s.t + life, by: -1 }; s.things.push(thing); return thing; };
const pointAt = (s, who, thing) => TC.aim(s, who, TC.xOf(thing) / TC.W, (TC.SHELVES[TC.shelfOf(thing)] - TC.CAN_H / 2) / TC.COUNTER);

test('tin can alley: the crosshair refuses bad values and stays in the stall; a gun needs 0.35 s between shots', () => {
  const s = TC.newRound(2, 45, seeded());
  for (const bad of [[NaN, 0], [0, Infinity], ['0.5', 0.5], [undefined, 1], [null, null]]) assert.equal(TC.aim(s, 0, ...bad), false);
  assert.equal(TC.aim(s, 2, 0.5, 0.5), false, 'no such player');
  assert.equal(TC.aim(s, 0, 7, -3), true);
  assert.deepEqual(s.aims[0], { x: TC.W, y: 0 }, 'a finger off the pad is at its edge');
  assert.equal(TC.aim(s, 0, 0.5, 1), true);
  assert.equal(s.aims[0].y, TC.COUNTER, 'the crosshair stays above the counter');
  assert.equal(TC.shoot(s, 5), null);
  assert.deepEqual(TC.shoot(s, 0), { kind: null, points: 0 }, 'nothing is up: a miss');
  for (let k = 0; k < 20; k++) TC.step(s, DT, () => 0.99);
  assert.equal(TC.shoot(s, 0), null, 'too soon after the last shot');
  TC.step(s, DT, () => 0.99); TC.step(s, DT, () => 0.99);
  assert.ok(TC.shoot(s, 0), '0.35 s later the gun is loaded again');
});

test('tin can alley: the first hit takes the can; the star can is 3 and the cat costs 2; a can that is down is safe', () => {
  const s = TC.newRound(3, 45, seeded());
  s.nextAt = 99; // nothing comes up by itself in this test
  const can = stand(s, 7, 'can');
  pointAt(s, 0, can); pointAt(s, 1, can);
  assert.deepEqual(TC.shoot(s, 0), { kind: 'can', points: 1 });
  assert.deepEqual(TC.shoot(s, 1), { kind: null, points: 0 }, 'the can is taken already');
  assert.equal(can.by, 0);
  for (let k = 0; k < 30; k++) TC.step(s, DT);
  assert.equal(s.things.length, 0, 'a can that fell is cleared away');

  const star = stand(s, 0, 'star'), cat = stand(s, 17, 'cat');
  pointAt(s, 1, star); pointAt(s, 2, cat);
  assert.deepEqual(TC.shoot(s, 1), { kind: 'star', points: 3 });
  assert.deepEqual(TC.shoot(s, 2), { kind: 'cat', points: -2 });
  assert.deepEqual(s.score, [1, 3, -2]);
  assert.deepEqual(TC.order(s), [[1], [0], [2]]);

  const late = stand(s, 9, 'can', 0.5), near = stand(s, 3, 'can');
  pointAt(s, 0, late);
  s.aims[1].x = TC.xOf(near) + TC.CAN_W; s.aims[1].y = TC.SHELVES[TC.shelfOf(near)] - 0.5; // beside the can, not on it
  for (let k = 0; k < 45; k++) TC.step(s, DT); // 0.75 s: the first can has gone down again
  assert.deepEqual(TC.shoot(s, 0), { kind: null, points: 0 }, 'a can that went down cannot be hit');
  assert.deepEqual(TC.shoot(s, 1), { kind: null, points: 0 }, 'a shot beside a can misses');
  s.score = [4, 4, 1];
  assert.deepEqual(TC.order(s), [[0, 1], [2]], 'equal points share a place');
});

test('tin can alley: things come up on free places, stay 1.2 to 2.5 s, and the round ends when the time is up', () => {
  for (const n of [2, 8]) {
    const rnd = seeded(n), s = TC.newRound(n, 45, rnd), seen = new Set(), kinds = { can: 0, star: 0, cat: 0 };
    let out;
    do {
      out = TC.step(s, DT, rnd);
      const up = s.things.filter((thing) => s.t < thing.until);
      assert.equal(new Set(up.map((thing) => thing.place)).size, up.length, 'one thing to a place');
      for (const thing of s.things) {
        if (seen.has(thing)) continue;
        seen.add(thing); kinds[thing.kind]++;
        const life = thing.until - thing.from;
        assert.ok(thing.place >= 0 && thing.place < 18 && (thing.kind === 'star' ? Math.abs(life - 1.2) < 1e-9 : life >= 1.6 && life <= 2.5));
      }
    } while (!out.done && s.t < 60);
    assert.ok(s.t >= 45 && s.t < 45 + 2 * DT);
    assert.ok(kinds.can > kinds.cat && kinds.cat > kinds.star && kinds.star > 0, `mostly cans, some cats, a few star cans (${JSON.stringify(kinds)})`);
    assert.ok(seen.size > 45 / (n === 2 ? 0.9 : 0.4), 'more players, more things');
    assert.deepEqual(out.done, [Array.from({ length: n }, (_, who) => who)], 'nobody shot: everyone shares the round');
  }
});

test('tin can alley: whole games with random aims and shots end by themselves, for 2 and for 8 players', () => {
  for (const [n, limit] of [[2, 45], [8, 45], [5, 8]]) {
    const rnd = seeded(n * 7);
    let hits = 0;
    wholeGame(n, limit === 8 ? 1 : 3, () => {
      const s = TC.newRound(n, limit, rnd);
      for (;;) {
        for (let who = 0; who < n; who++) {
          if (rnd() < 0.1) { const thing = s.things[Math.floor(rnd() * s.things.length)]; if (thing && rnd() < 0.5) pointAt(s, who, thing); else TC.aim(s, who, rnd(), rnd()); }
          if (rnd() < 0.2 && TC.shoot(s, who)?.kind) hits++;
        }
        const { done } = TC.step(s, DT, rnd);
        if (done) { assert.ok(s.t <= limit + DT); assert.ok(s.score.every(Number.isInteger)); return done; }
      }
    });
    assert.ok(hits > 0, 'some shots hit');
  }
});

// ---------- Mini Golf ----------

const near = (x, y, [x0, y0, x1, y1]) => Math.hypot(x - Math.max(x0, Math.min(x, x1)), y - Math.max(y0, Math.min(y, y1))); // from a point to a block
// Step until the ball of `who` lies still or is in the cup (or the hole ends). Returns everything that happened.
function roll(s, who = 0, away = []) {
  const seen = { clack: false, dropped: [], holed: false };
  for (let k = 0; k < 1200; k++) {
    const out = MG.step(s, DT, away);
    seen.clack ||= out.clack; seen.dropped.push(...out.dropped); seen.holed ||= out.holed;
    if (out.holed || s.balls[who].in || MG.canPutt(s, who)) return seen;
  }
  assert.fail('the ball never came to rest');
}
const one = (hole, limit = 1e9) => MG.newGame(1, { holes: [HOLES[hole]], limit });

test('mini golf: nine holes, each with a clear tee for eight balls, a clear cup and walls a ball cannot jump', () => {
  assert.equal(HOLES.length, 9);
  HOLES.forEach((hole, k) => {
    const blocks = (t) => [...(hole.walls ?? []), ...(hole.gate ? [MG.gateOf(hole, t)] : [])];
    const clear = (x, y, room, what) => {
      assert.ok(x >= room && x <= MG.W - room && y >= room && y <= MG.H - room, `hole ${k + 1}: ${what} is on the floor`);
      for (let t = 0; t < (hole.gate?.every ?? 0) + 0.1; t += 0.1) for (const block of blocks(t)) assert.ok(near(x, y, block) >= room, `hole ${k + 1}: ${what} is clear of the walls`);
      for (const [bx, by, br] of hole.bumpers ?? []) assert.ok(Math.hypot(x - bx, y - by) >= br + room, `hole ${k + 1}: ${what} is clear of the bumpers`);
    };
    MG.SPOTS.forEach(([dx, dy], spot) => {
      clear(hole.tee[0] + dx, hole.tee[1] + dy, MG.BALL, `tee spot ${spot + 1}`);
      assert.ok(Math.hypot(hole.tee[0] + dx - hole.cup[0], hole.tee[1] + dy - hole.cup[1]) > 3, 'the cup is not on the tee');
    });
    clear(hole.cup[0], hole.cup[1], MG.CUP + MG.BALL, 'the cup');
    for (const [x0, y0, x1, y1] of [...blocks(0), ...(hole.sand ?? [])]) assert.ok(x1 - x0 >= 0.3 && y1 - y0 >= 0.3 && x0 >= 0 && y0 >= 0 && x1 <= MG.W && y1 <= MG.H, `hole ${k + 1}: every block has a size and is on the floor`);
  });
  for (let a = 0; a < MG.SPOTS.length; a++) for (let b = a + 1; b < MG.SPOTS.length; b++) assert.ok(Math.hypot(MG.SPOTS[a][0] - MG.SPOTS[b][0], MG.SPOTS[a][1] - MG.SPOTS[b][1]) >= MG.BALL * 2, 'no two balls share a tee spot');
  assert.deepEqual(MG.gateOf(HOLES[5], 0), HOLES[5].gate.box, 'a gate starts in its box');
  assert.deepEqual(MG.gateOf(HOLES[5], HOLES[5].gate.every / 2).map((v) => +v.toFixed(6)), [8.8, 4.5, 9.2, 6.5], 'and is at the far end half way through its time');
  assert.equal(MG.gateOf(HOLES[0], 1), null);
});

test('mini golf: a putt refuses bad values, a short pull, a ball that rolls and a ball in the cup', () => {
  const s = MG.newGame(2, { holes: HOLES.slice(0, 2) });
  for (const bad of [[NaN, 0], [0, Infinity], ['1', 0], [undefined, 1], [0, 0], [0.05, 0.05]]) assert.equal(MG.putt(s, 0, ...bad), false);
  assert.equal(MG.putt(s, 2, 1, 0), false, 'no such player');
  assert.equal(s.balls[0].strokes, 0);
  assert.equal(MG.putt(s, 0, 0, 30), true);
  assert.equal(s.balls[0].vy, 12, 'a pull past full is a full pull');
  assert.equal(s.balls[0].strokes, 1);
  assert.equal(MG.canPutt(s, 0), false);
  assert.equal(MG.putt(s, 0, 1, 0), false, 'the ball rolls: no putt');
  assert.equal(MG.strokesOf(s, 0), 1);
  roll(s);
  assert.equal(MG.putt(s, 0, 0, -0.5), true, 'it lies still again');
  assert.equal(s.balls[0].strokes, 2);
  roll(s);
  Object.assign(s.balls[0], { x: HOLES[0].cup[0] - 0.2, y: HOLES[0].cup[1] }); // lying on the lip of the cup: it drops
  assert.deepEqual(MG.step(s, DT).dropped, [0]);
  assert.equal(MG.putt(s, 0, 1, 0), false, 'a ball in the cup stays there');
  assert.equal(MG.putt(s, 1, 0.5, 0), true, 'the other player plays on');
});

test('mini golf: a slow ball drops into the cup and a fast one runs over it; walls, sand and the gate do their work', () => {
  let s = one(0);
  const [cx, cy] = HOLES[0].cup, b = s.balls[0], len = Math.hypot(cx - b.x, cy - b.y);
  assert.equal(MG.putt(s, 0, (cx - b.x) / len * 0.94, (cy - b.y) / len * 0.94), true); // from the tee, straight at the cup, a little under a full pull
  assert.deepEqual(roll(s).dropped, [0], 'the ball is slow when it gets there, and drops');
  assert.deepEqual([s.stage, s.last[0], s.total[0], s.aces[0], s.missed[0]], ['over', 1, 1, 1, 0], 'a hole in one');

  s = one(0);
  Object.assign(s.balls[0], { x: cx - 2, y: cy });
  MG.putt(s, 0, 1, 0);
  while (s.balls[0].x < cx + 1) assert.deepEqual(MG.step(s, DT).dropped, [], 'two units from the cup a full pull is too fast: the ball runs over it');

  s = one(1);
  Object.assign(s.balls[0], { x: 2, y: 4.5 });
  MG.putt(s, 0, 1, 0);
  roll(s);
  assert.ok(s.balls[0].x < 7.7 - MG.BALL + 1e-9, 'the block stops the straight putt');

  const far = [0, 4].map((hole) => { const g = one(hole); Object.assign(g.balls[0], { x: 2, y: 4.5 }); MG.putt(g, 0, 0.8, 0); roll(g); return g.balls[0].x; });
  assert.ok(far[1] > 6 && far[1] < far[0] - 3, `sand stops a ball short (${far.map((x) => x.toFixed(1))})`);

  s = one(5); // the gate is in the upper half of the gap at the start
  Object.assign(s.balls[0], { x: 7.5, y: 3.5 });
  MG.putt(s, 0, 0.4, 0);
  roll(s);
  assert.ok(s.balls[0].x < 8.8, 'a ball does not go through the gate');
  s = one(5);
  Object.assign(s.balls[0], { x: 7.5, y: 5.5 });
  MG.putt(s, 0, 0.6, 0);
  roll(s);
  assert.ok(s.balls[0].x > 9.2, 'and goes through the gap beside it');
  s = one(5);
  Object.assign(s.balls[0], { x: 9, y: 5.5 }); // at rest where the gate will come
  for (let k = 0; k < 240; k++) { MG.step(s, DT); assert.ok(near(s.balls[0].x, s.balls[0].y, MG.gateOf(HOLES[5], s.t)) >= MG.BALL - 1e-6, 'the gate pushes a ball out of its way'); }

  s = one(3);
  Object.assign(s.balls[0], { x: 5, y: 4.5 });
  MG.putt(s, 0, 0.5, 0);
  const out = roll(s);
  assert.ok(out.clack && s.balls[0].x < 8 - 0.55, 'a bumper sends the ball back');
});

test('mini golf: the balls knock each other, but not a ball that still waits on the tee', () => {
  const s = MG.newGame(3, { holes: [HOLES[0]], limit: 1e9 }), [a, b, c] = s.balls;
  Object.assign(a, { x: 6, y: 4.5, strokes: 1 }); Object.assign(b, { x: 8, y: 4.5, strokes: 1 }); Object.assign(c, { x: 7, y: 4.5 }); // c has not been hit yet
  MG.putt(s, 0, 0.5, 0);
  const out = roll(s);
  roll(s, 1);
  assert.ok(out.clack);
  assert.ok(b.x > 8.5, 'the ball that was hit rolls on');
  assert.equal(b.strokes, 1, 'and that costs its player no stroke');
  assert.deepEqual([c.x, c.y], [7, 4.5], 'the ball on the tee is not in the way');
});

test('mini golf: the time limit ends a hole, a ball not in counts strokes plus 3 and at least 6, and nobody waits for an away player', () => {
  let s = MG.newGame(3, { holes: HOLES.slice(0, 2), limit: 45 });
  MG.putt(s, 1, 0, 1); MG.putt(s, 2, 0, 1);
  let out;
  for (let k = 0; k < 500; k++) { out = MG.step(s, DT); if (MG.canPutt(s, 2)) MG.putt(s, 2, 0, k % 2 ? 1 : -1); } // player 2 putts away from the cup, again and again
  assert.ok(s.balls[2].strokes >= 4);
  const strokes = s.balls[2].strokes;
  while (!out.holed) out = MG.step(s, DT);
  assert.ok(s.t >= 45 && s.t < 45 + 2 * DT);
  assert.deepEqual(s.last, [6, 6, strokes + 3], 'no putt: 6. One putt: 6. Many: strokes plus 3');
  assert.deepEqual(s.missed, [1, 1, 1]);
  assert.equal(s.stage, 'rest');
  assert.equal(MG.putt(s, 0, 1, 0), false, 'no putt between two holes');
  assert.equal(MG.strokesOf(s, 0), 6);
  let steps = 0;
  do { out = MG.step(s, DT); steps++; } while (!out.teed);
  assert.ok(Math.abs(steps * DT - 3) < 0.05, 'the next hole comes after 3 s');
  assert.deepEqual([s.hole, s.stage, s.t, s.balls[0].strokes], [1, 'putt', 0, 0]);
  assert.deepEqual([s.balls[1].x, s.balls[1].y], [HOLES[1].tee[0] + MG.SPOTS[1][0], HOLES[1].tee[1] + MG.SPOTS[1][1]]);

  s = MG.newGame(2, { holes: [HOLES[0]] });
  Object.assign(s.balls[0], { x: HOLES[0].cup[0], y: HOLES[0].cup[1], strokes: 2 });
  out = MG.step(s, DT, [false, true]); // player 0 drops; player 1's phone is gone
  assert.deepEqual([out.dropped, out.holed, out.over], [[0], true, true]);
  assert.deepEqual(s.total, [2, 6]);
  assert.deepEqual(MG.order(s), [[0], [1]], 'the fewest strokes win');
  assert.deepEqual(MG.step(s, DT), { clack: false, dropped: [], holed: false, teed: false, over: true }, 'a game that is over stays over');
});

// How far every square of a hole is from the cup when a ball has to go round the walls and the bumpers.
function wayToCup(hole) {
  const C = 0.25, cols = MG.W / C, rows = MG.H / C, far = new Float64Array(cols * rows).fill(Infinity);
  const open = (c, r) => {
    const x = (c + 0.5) * C, y = (r + 0.5) * C;
    return c >= 0 && r >= 0 && c < cols && r < rows && !(hole.walls ?? []).some((wall) => near(x, y, wall) < MG.BALL) && !(hole.bumpers ?? []).some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br + MG.BALL);
  };
  const cell = (x, y) => Math.min(rows - 1, Math.floor(y / C)) * cols + Math.min(cols - 1, Math.floor(x / C)), queue = [cell(...hole.cup)];
  far[queue[0]] = 0;
  for (let k = 0; k < queue.length; k++) {
    const c = queue[k] % cols, r = Math.floor(queue[k] / cols);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = (r + dr) * cols + c + dc;
      if (open(c + dc, r + dr) && far[next] === Infinity) { far[next] = far[queue[k]] + C; queue.push(next); }
    }
  }
  return (x, y) => far[cell(x, y)];
}

// A patient player: of many putts tried out, it takes the one that drops, or else the one that ends nearest the cup.
function playHole(k, spot) {
  const s = one(k), far = wayToCup(HOLES[k]);
  Object.assign(s.balls[0], { x: HOLES[k].tee[0] + MG.SPOTS[spot][0], y: HOLES[k].tee[1] + MG.SPOTS[spot][1] });
  while (!s.balls[0].in && s.balls[0].strokes < 10) {
    let best = null;
    for (let turn = 0; turn < 72 && !best?.in; turn++) for (const power of [0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
      const g = structuredClone(s), a = turn * Math.PI / 36;
      MG.putt(g, 0, Math.cos(a) * power, Math.sin(a) * power);
      roll(g);
      const b = g.balls[0], left = b.in ? -1 : far(b.x, b.y);
      if (!best || left < best.left) best = { left, in: b.in, a, power };
      if (b.in) break;
    }
    MG.putt(s, 0, Math.cos(best.a) * best.power, Math.sin(best.a) * best.power);
    roll(s);
  }
  return s.balls[0];
}

test('mini golf: every hole can be finished, from the first tee spot and from the last', () => {
  const took = HOLES.map((_, k) => [0, 7].map((spot) => {
    const b = playHole(k, spot);
    assert.ok(b.in, `hole ${k + 1} from tee spot ${spot + 1}: in the cup (${b.strokes} strokes so far)`);
    return b.strokes;
  }));
  assert.ok(took.flat().every((n) => n <= 6), `no hole needs more than 6 good putts (${took.join(' | ')})`);
});

test('mini golf: whole games with random putts end by themselves, for 2 and for 8 players', () => {
  for (const [n, options, most] of [[2, undefined, 9 * 48], [8, undefined, 9 * 48], [5, { holes: HOLES.slice(0, 1), limit: 8 }, 8]]) {
    const rnd = seeded(n * 3), s = MG.newGame(n, options), away = Array.from({ length: n }, (_, who) => n === 8 && who === 7); // in the big game one phone is gone
    let t = 0, holes = 0, out;
    do {
      for (let who = 0; who < n; who++) if (!away[who] && MG.canPutt(s, who) && rnd() < 0.04) MG.putt(s, who, rnd() * 2 - 1, rnd() * 2 - 1);
      out = MG.step(s, DT, away);
      t += DT;
      if (out.holed) holes++;
      assert.ok(s.balls.every((b) => Number.isFinite(b.x + b.y + b.vx + b.vy) && b.x >= MG.BALL - 1e-6 && b.x <= MG.W - MG.BALL + 1e-6 && b.y >= MG.BALL - 1e-6 && b.y <= MG.H - MG.BALL + 1e-6), 'every ball is on the floor');
    } while (!out.over && t < most + 5);
    assert.ok(out.over && t <= most + DT * 20, `the game ends by itself (${t.toFixed(0)} s)`);
    assert.equal(holes, options ? 1 : 9);
    everyone(MG.order(s), n);
    assert.ok(s.total.every((strokes) => Number.isInteger(strokes) && strokes >= holes), 'everyone has at least a stroke a hole');
    if (n === 8) assert.equal(s.total[7], 9 * MG.LEAST, 'the player who is away gets 6 a hole');
  }
});
