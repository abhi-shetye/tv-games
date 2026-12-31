// The rules of batch H: Skip Rope, Statues, Gully Cricket and Keep It Up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as SR from '../games/skip-rope/rules.js';
import * as ST from '../games/statues/rules.js';
import * as GC from '../games/gully-cricket/rules.js';
import * as KU from '../games/keep-it-up/rules.js';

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

// ---------- Skip Rope ----------

// Step until the rope passes the feet; returns that step's report.
function untilPass(s, rnd, each = () => {}) {
  for (let k = 0; k < 600; k++) {
    each();
    const e = SR.step(s, DT, rnd);
    if (e.passed) return e;
  }
  throw new Error('the rope never came round');
}
// Seconds until the rope is at the feet.
const ropeIn = (s) => (1 - s.a) * s.pace;

test('skip rope: a jump refuses a player who is not there, out, in the air or only just down', () => {
  const s = SR.newRound(2);
  for (const who of [-1, 2, 0.5, 'x', null, undefined, '__proto__']) assert.equal(SR.jump(s, who), false);
  assert.equal(SR.jump(s, 0), true);
  assert.equal(SR.jump(s, 0), false, 'already in the air');
  for (let k = 0; k < 13; k++) SR.step(s, DT);
  assert.ok(SR.lift(s, 0) > 0.9, 'at the top half way through');
  for (let k = 0; k < 14; k++) SR.step(s, DT);
  assert.equal(SR.lift(s, 0), 0, 'down again');
  assert.equal(SR.jump(s, 0), false, 'feet on the ground for a moment first');
  for (let k = 0; k < 6; k++) SR.step(s, DT);
  assert.equal(SR.jump(s, 0), true);
  s.row[1].alive = false;
  assert.equal(SR.jump(s, 1), false, 'out');
});

test('skip rope: whoever is on the ground when the rope passes is out, and the last one skipping wins', () => {
  const s = SR.newRound(4);
  let early = false;
  // 0 and 1 jump in time, 2 jumps far too early and is down again, 3 never jumps.
  const e = untilPass(s, Math.random, () => {
    if (!early && s.t > 0.5) early = SR.jump(s, 2);
    if (ropeIn(s) < 0.25) { SR.jump(s, 0); SR.jump(s, 1); }
  });
  assert.deepEqual(e.caught, [2, 3]);
  assert.ok(Math.abs(s.t - SR.FIRST) < 2 * DT, 'the first turn takes its time');
  assert.equal(SR.over(s), false, 'two are still skipping');
  const e2 = untilPass(s, Math.random, () => { if (ropeIn(s) < 0.25) SR.jump(s, 1); });
  assert.deepEqual(e2.caught, [0]);
  assert.equal(SR.over(s), true);
  assert.deepEqual(SR.order(s), [[1], [0], [2, 3]], 'caught by the same turn: a shared place');
});

test('skip rope: every turn is a little quicker down to the quickest, and the pace changes only from the sixth turn', () => {
  const plain = SR.newRound(2), times = [];
  for (let k = 0; k < 40; k++) { const from = plain.t; untilPass(plain, () => 0.99); times.push(plain.t - from); }
  for (let k = 1; k < times.length; k++) assert.ok(times[k] <= times[k - 1] + DT * 1.5, 'never slower without a change of pace');
  assert.ok(Math.abs(times[1] - SR.FIRST * SR.QUICKER) <= DT * 1.5);
  assert.ok(Math.abs(times.at(-1) - SR.LEAST) <= DT * 1.5, `down to the quickest: ${times.at(-1)}`);

  const odd = SR.newRound(2), paces = [];
  for (let k = 0; k < 12; k++) { paces.push([odd.pace, odd.usual]); untilPass(odd, () => 0); } // rnd 0: always odd, and the quick kind
  paces.forEach(([pace, usual], k) => {
    if (k + 1 < SR.ODD_FROM) assert.equal(pace, usual, `turn ${k + 1} is plain`);
    else assert.ok(Math.abs(pace - Math.max(SR.LEAST, usual * SR.ODD_PACE[0])) < 1e-12, `turn ${k + 1} is quick`);
  });
  const slow = SR.newRound(2);
  let rolls = 0;
  for (let k = 0; k < 30; k++) untilPass(slow, () => (rolls++ % 2 ? 0.9 : 0)); // odd, and the slow kind
  assert.ok(Math.abs(slow.pace - SR.LEAST * SR.ODD_PACE[1]) < 1e-12 && slow.pace <= SR.FIRST);
});

test('skip rope: players who never miss share the round when its time is up', () => {
  const s = SR.newRound(3, 0.7, 8), rnd = seeded(3);
  let steps = 0;
  while (!SR.over(s)) {
    for (let who = 0; who < 2; who++) if (ropeIn(s) < 0.2) SR.jump(s, who);
    SR.step(s, DT, rnd);
    assert.ok(++steps < 8 * 60 + 5);
  }
  assert.ok(s.t >= 8 && s.turn > 8);
  assert.deepEqual(SR.order(s), [[0, 1], [2]]);
});

test('skip rope: whole games with random taps end by themselves, with everyone in the order', () => {
  for (const n of [2, 3, 7, 16]) {
    const rnd = seeded(n);
    wholeGame(n, 3, () => {
      const s = SR.newRound(n);
      for (let steps = 0; !SR.over(s); steps++) {
        for (let who = 0; who < n; who++) if (rnd() < 0.05) SR.jump(s, who);
        SR.step(s, DT, rnd);
        assert.ok(steps < SR.LIMIT * 60 + 5, 'a round ends by itself');
      }
      return SR.order(s);
    });
  }
});

// ---------- Statues ----------

test('statues: the button takes 1 and 0 only, from a player who is there', () => {
  const s = ST.newRound(2);
  for (const who of [-1, 2, 0.5, 'x', null, undefined]) assert.equal(ST.hold(s, who, 1), false);
  for (const on of [true, false, '1', 2, -1, NaN, null, undefined, [1], {}]) assert.equal(ST.hold(s, 0, on), false, `refuses ${String(on)}`);
  assert.equal(s.runners[0].on, false);
  assert.equal(ST.hold(s, 0, 1), true);
  assert.equal(s.runners[0].on, true);
  assert.equal(ST.hold(s, 0, 0), true);
  assert.equal(s.runners[0].on, false);
});

test('statues: the watcher looks away, warns, then watches, each for its own time', () => {
  const rnd = seeded(7), s = ST.newRound(2, 1e9, rnd), took = { away: [], warn: [], watch: [] };
  let from = 0, eye = s.eye;
  for (let k = 0; k < 60 * 600; k++) {
    const e = ST.step(s, DT, rnd);
    if (!e.eye) continue;
    took[eye].push(s.t - from);
    assert.equal(e.eye, { away: 'warn', warn: 'watch', watch: 'away' }[eye], 'always in this order');
    from = s.t;
    eye = e.eye;
  }
  const span = (list) => [Math.min(...list), Math.max(...list)];
  assert.ok(took.watch.length > 80);
  const [a0, a1] = span(took.away), [w0, w1] = span(took.warn), [l0, l1] = span(took.watch);
  assert.ok(a0 >= ST.AWAY[0] - DT * 1.5 && a1 <= ST.AWAY[1] + DT * 1.5 && a1 - a0 > 1.5, `away ${a0} to ${a1}`);
  assert.ok(w0 >= ST.WARN - DT * 1.5 && w1 <= ST.WARN + DT * 1.5, `warning ${w0} to ${w1}`);
  assert.ok(l0 >= ST.WATCH[0] - DT * 1.5 && l1 <= ST.WATCH[1] + DT * 1.5 && l1 - l0 > 0.8, `watching ${l0} to ${l1}`);
});

test('statues: let go as the watcher turns and you are safe; still moving a quarter of a second later and you go back', () => {
  const mid = () => 0.5, s = ST.newRound(4, 60, mid); // it looks away for 2.75 s and watches for 1.85 s
  const [keeps, stops, late, sneaks] = s.runners;
  for (const who of [0, 1, 2]) ST.hold(s, who, 1);
  for (let k = 0; k < 9; k++) ST.step(s, DT, mid);
  assert.ok(Math.abs(keeps.v - ST.SPEED / 2) < 1e-9, 'half speed half way through the start');
  for (let k = 0; k < 10; k++) ST.step(s, DT, mid);
  assert.ok(Math.abs(keeps.v - ST.SPEED) < 1e-12, 'a full run after the start');

  let turned = 0, lookedAway = 0, stoppedAt = 0;
  const back = new Map();
  for (let k = 0; k < 60 * 6 && !lookedAway; k++) {
    const e = ST.step(s, DT, mid);
    if (e.eye === 'watch') { turned = s.t; ST.hold(s, 1, 0); }
    if (turned && s.t - turned > 0.15) ST.hold(s, 2, 0);
    if (turned && s.t - turned > 1) ST.hold(s, 3, 1);
    if (turned && !stoppedAt && stops.v === 0) stoppedAt = s.t;
    for (const who of e.back) { back.set(who, s.t - turned); assert.equal(s.runners[who].x, 0); }
    if (e.eye === 'away') { lookedAway = s.t; assert.deepEqual(e.free, [0, 2, 3]); }
    else if (turned) assert.ok([keeps, late, sneaks].every((r) => !r.caught || (r.x === 0 && r.v === 0)), 'a runner who was sent back waits at the start');
  }
  assert.ok(turned > 2.75 + ST.WARN - DT * 2 && lookedAway > turned + 1.8);
  assert.ok(stoppedAt - turned <= ST.STOP + DT * 2 && stoppedAt - turned < ST.GRACE, `standing ${stoppedAt - turned} s after the turn`);
  assert.equal(back.has(1), false, 'let go at the turn: safe');
  assert.ok(stops.x > 0.25 && stops.caught === false);
  assert.ok(Math.abs(back.get(0) - ST.GRACE) < DT * 2, 'never let go: back when the grace is over');
  assert.ok(Math.abs(back.get(2) - ST.GRACE) < DT * 2, 'let go too late: still moving, back');
  assert.ok(back.get(3) > 1 && back.get(3) < 1 + DT * 3, 'a step while it watches: back at once');
  assert.deepEqual([keeps.backs, stops.backs, late.backs, sneaks.backs], [1, 0, 1, 1]);
  for (let k = 0; k < 30; k++) ST.step(s, DT, mid);
  assert.ok(keeps.x > 0 && sneaks.x > 0 && late.x === 0, 'free again: a button that is still held runs');
});

test('statues: the round ends when three are home or its time is up; the order is home first, then furthest', () => {
  const s = ST.newRound(6, 30);
  assert.equal(s.need, 3);
  assert.equal(ST.newRound(2).need, 1, 'two players: the first one home ends it');
  assert.equal(ST.newRound(3).need, 2);
  assert.equal(ST.newRound(16).need, 3);
  Object.assign(s.runners[4], { x: 1, home: 12 });
  Object.assign(s.runners[1], { x: 1, home: 9.5 });
  s.runners[0].x = 0.4; s.runners[2].x = 0.9; s.runners[5].x = 0.4;
  assert.equal(ST.over(s), false);
  assert.deepEqual(ST.order(s), [[1], [4], [2], [0, 5], [3]]);
  Object.assign(s.runners[2], { x: 1, home: 12 });
  assert.equal(ST.over(s), true);
  assert.deepEqual(ST.order(s), [[1], [2, 4], [0, 5], [3]], 'home in the same step: a shared place');
  const late = ST.newRound(4, 30);
  late.t = 29.99;
  assert.equal(ST.over(late), false);
  ST.step(late, DT);
  assert.equal(ST.over(late), true);
  assert.deepEqual(ST.order(late), [[0, 1, 2, 3]]);
});

test('statues: runners who stop in time get home, the bolder ones first, and that ends the round', () => {
  const rnd = seeded(11), s = ST.newRound(6, ST.LIMIT, rnd);
  let steps = 0;
  for (; !ST.over(s); steps++) {
    ST.hold(s, 0, s.eye === 'watch' ? 0 : 1); // 0 and 1 run through the warning and let go at the turn
    ST.hold(s, 1, s.eye === 'watch' ? 0 : 1);
    ST.hold(s, 2, s.eye === 'away' ? 1 : 0); // 2 and 3 stop at the warning
    ST.hold(s, 3, s.eye === 'away' ? 1 : 0);
    ST.hold(s, 4, 1); // 4 never lets go, 5 never runs
    ST.step(s, DT, rnd);
    assert.ok(steps < ST.LIMIT * 60, 'well before the time is up');
  }
  const order = ST.order(s);
  everyone(order, 6);
  assert.deepEqual(order.slice(0, 2), [[0, 1], [2, 3]]);
  assert.equal(s.runners[0].backs + s.runners[2].backs, 0);
  assert.ok(s.runners[4].backs > 2 && s.runners[5].x === 0);
  assert.ok(s.t > 1 / ST.SPEED && s.t < 40, `a round of ${s.t} s`);
});

test('statues: whole games with random presses end by themselves, with everyone in the order', () => {
  for (const n of [2, 3, 7, 16]) {
    const rnd = seeded(20 + n);
    wholeGame(n, 3, () => {
      const s = ST.newRound(n, ST.LIMIT, rnd);
      for (let steps = 0; !ST.over(s); steps++) {
        for (let who = 0; who < n; who++) if (rnd() < 0.03) ST.hold(s, who, rnd() < 0.6 ? 1 : 0);
        ST.step(s, DT, rnd);
        assert.ok(steps < ST.LIMIT * 60 + 5, 'a round ends by itself');
      }
      return ST.order(s);
    });
  }
});

// ---------- Gully Cricket ----------

// Dice that bowl the same ball every time: T seconds to the bat, on the stumps or not, slower than it looks or not.
function fixed(T, stumps, slow = false) {
  const rolls = [(T - GC.FLIGHT[0]) / (GC.FLIGHT[1] - GC.FLIGHT[0]), slow ? 0 : 0.99, stumps ? 0 : 0.99];
  let k = 0;
  return () => rolls[k++ % 3];
}
// Step to the moment that is `off` seconds from the ball reaching the bat, as a tap from a phone is heard.
function flyTo(s, off, rnd) {
  while (s.stage !== 'fly') GC.step(s, DT, rnd);
  while (s.tau < s.ball.T + GC.LAG + off - DT / 2) GC.step(s, DT, rnd);
}
// Step to the run-up of the next ball, or to the end of the match.
function nextBall(s, rnd) {
  for (const n = s.n; s.n === n && !GC.over(s);) GC.step(s, DT, rnd);
}

test('gully cricket: a swing counts once a ball, while the ball is on its way, from a batter who is in', () => {
  const rnd = fixed(1.25, false), s = GC.newMatch(2, 12, 0.5, 0.5, rnd);
  assert.equal(s.stage, 'run');
  assert.equal(GC.swing(s, 0), null, 'the bowler is still running up');
  flyTo(s, 0, rnd);
  for (const who of [-1, 2, 0.5, 'x', null, undefined]) assert.equal(GC.swing(s, who), null);
  assert.equal(GC.swing(s, 0), 6);
  assert.equal(GC.swing(s, 0), null, 'one swing a ball');
  while (s.stage === 'fly') GC.step(s, DT, rnd);
  assert.equal(GC.swing(s, 1), null, 'the ball is over');
  assert.equal(s.bats[1].last, 'left');
  nextBall(s, rnd);
  flyTo(s, 0, rnd);
  s.bats[1].in = false;
  assert.equal(GC.swing(s, 1), null, 'innings over');
  assert.deepEqual(s.bats.map((b) => b.runs), [6, 0]);
});

test('gully cricket: how close the swing is to the ball decides the runs; an edge is caught', () => {
  const rnd = fixed(1.25, false), s = GC.newMatch(2, 40, 0.2, 0.2, rnd);
  const tries = [[0, 6], [0.04, 6], [-0.04, 6], [0.085, 4], [-0.085, 4], [0.14, 2], [-0.14, 2], [0.205, 1], [-0.205, 1], [-0.6, 'miss'], [0.32, 'caught'], [-0.32, 'caught']];
  for (const [off, made] of tries) {
    flyTo(s, off, rnd);
    assert.equal(GC.swing(s, 0), made, `a swing ${off} s from the ball`);
    nextBall(s, rnd);
    assert.deepEqual(s.bats.map((b) => b.last), [null, null], 'a new ball: nothing made of it yet');
  }
  assert.deepEqual(s.bats[0], { runs: 32, wkts: 2, sixes: 3, in: true, last: null });
  assert.deepEqual(s.bats[1], { runs: 0, wkts: 0, sixes: 0, in: true, last: null }, 'wide balls may be left alone');
  assert.deepEqual(GC.HITS.map(([within]) => within), [0.06, 0.11, 0.17, 0.24]);
});

test('gully cricket: a ball on the stumps bowls whoever did not hit it, three wickets end an innings, and all out ends the match', () => {
  const rnd = fixed(1.25, true), s = GC.newMatch(3, 5, 0.2, 0.2, rnd);
  for (let ball = 1; ball <= 3; ball++) { // 0 hits every ball, 1 never swings, 2 swings far too early
    flyTo(s, -0.7, rnd);
    assert.equal(GC.swing(s, 2), 'miss');
    flyTo(s, 0, rnd);
    assert.equal(GC.swing(s, 0), 6);
    assert.equal(s.bats[1].last, null, 'not bowled before the ball is there');
    while (!GC.step(s, DT, rnd).judged);
    assert.deepEqual(s.bats.map((b) => b.last), [6, 'bowled', 'bowled']);
    assert.deepEqual(s.bats.map((b) => b.wkts), [0, ball, ball]);
    nextBall(s, rnd);
  }
  assert.deepEqual(s.bats.map((b) => b.in), [true, false, false]);
  assert.equal(s.n, 4, 'the match goes on for the batter who is in');
  while (!GC.over(s)) GC.step(s, DT, rnd);
  assert.equal(s.n, 5);
  assert.deepEqual(s.bats.map((b) => b.wkts), [2, 3, 3], 'no more wickets than three');
  assert.deepEqual(GC.order(s), [[0], [1, 2]]);

  const all = GC.newMatch(4, 12, 0.2, 0.2, rnd);
  while (!GC.over(all)) GC.step(all, DT, rnd);
  assert.equal(all.n, 3, 'everyone bowled three times: the match is over after three balls');
  assert.deepEqual(GC.order(all), [[0, 1, 2, 3]]);
});

test('gully cricket: balls take 0.9 to 1.6 s, about half are on the stumps, and a slower ball only shows it after the bounce', () => {
  const rnd = seeded(4), seen = [];
  for (let k = 0; k < 400; k++) seen.push(GC.newMatch(1, 12, 2, 2, rnd).ball);
  assert.ok(seen.every((b) => b.T >= GC.FLIGHT[0] && b.T <= GC.FLIGHT[1]));
  assert.ok(Math.max(...seen.map((b) => b.T)) - Math.min(...seen.map((b) => b.T)) > 0.6);
  const share = (key) => seen.filter((b) => b[key]).length / seen.length;
  assert.ok(share('stumps') > 0.4 && share('stumps') < 0.6, `on the stumps: ${share('stumps')}`);
  assert.ok(share('slow') > 0.2 && share('slow') < 0.4, `slower: ${share('slow')}`);

  const plain = { T: 1.2, slow: false }, slow = { T: 1.2, slow: true }, quick = { T: 1.2 * GC.LOOK, slow: false };
  assert.ok(Math.abs(GC.where(plain, 0.6) - 0.5) < 1e-12 && Math.abs(GC.where(plain, 1.2) - 1) < 1e-12);
  assert.ok(Math.abs(GC.where(slow, 1.2) - 1) < 1e-12, 'it is at the bat when its time is up');
  for (let tau = 0.02; tau < 1.6; tau += 0.02) {
    assert.ok(GC.where(slow, tau) > GC.where(slow, tau - 0.02), 'always on its way');
    if (GC.where(slow, tau) <= GC.PITCH) assert.ok(Math.abs(GC.where(slow, tau) - GC.where(quick, tau)) < 1e-12, 'up to the bounce it looks like a quicker ball');
    else if (tau < 1.2) assert.ok(GC.where(slow, tau) > GC.where(plain, tau) && GC.where(slow, tau) < GC.where(quick, tau));
  }
});

test('gully cricket: most runs wins, then fewer wickets', () => {
  const s = GC.newMatch(5);
  [[10, 2], [12, 3], [10, 0], [0, 0], [10, 2]].forEach(([runs, wkts], who) => Object.assign(s.bats[who], { runs, wkts }));
  assert.deepEqual(GC.order(s), [[1], [2], [0, 4], [3]]);
});

test('gully cricket: whole matches with random taps end by themselves, with everyone in the order', () => {
  const longest = (balls, runUp, show) => balls * (runUp + GC.FLIGHT[1] + GC.EDGE + GC.LAG + show);
  assert.ok(longest(3, 0.4, 0.5) < 10, 'the short match is over within 10 seconds');
  assert.ok(longest(GC.BALLS, GC.RUN_UP, GC.SHOW) < 90);
  for (const [n, balls, runUp, show] of [[2, 12, 2, 2.6], [3, 12, 2, 2.6], [16, 12, 2, 2.6], [16, 3, 0.4, 0.5]]) {
    const rnd = seeded(40 + n);
    wholeGame(n, 1, () => {
      const s = GC.newMatch(n, balls, runUp, show, rnd);
      for (let steps = 0; !GC.over(s); steps++) {
        for (let who = 0; who < n; who++) if (rnd() < 0.02) GC.swing(s, who);
        GC.step(s, DT, rnd);
        assert.ok(steps < (longest(balls, runUp, show) + 1) * 60, 'the match ends by itself');
      }
      assert.ok(s.n <= balls && s.bats.every((b) => b.wkts <= GC.WICKETS && b.runs <= s.n * 6 && b.in === b.wkts < GC.WICKETS));
      if (n === 16 && balls === 12) assert.ok(new Set(s.bats.map((b) => b.runs)).size > 3, 'random taps do score now and then');
      return GC.order(s);
    });
  }
});

// ---------- Keep It Up ----------

const mid = () => 0.5; // dice that add no wobble to a bounce
// A game with no balloons of its own, and none to come: the test puts in the ones it needs.
function emptyGame(players) {
  const s = KU.newGame(players);
  s.due = 1e9;
  return s;
}

test('keep it up: a hand goes where the finger is, inside the field, and refuses anything but a number', () => {
  const s = KU.newGame(2), was = s.hands[0].x;
  for (const who of [-1, 2, 0.5, 'x', null, undefined]) assert.equal(KU.reach(s, who, 0.5), false);
  for (const x of [NaN, Infinity, '0.5', null, undefined, [0.5], {}]) assert.equal(KU.reach(s, 0, x), false, `refuses ${String(x)}`);
  assert.equal(s.hands[0].x, was);
  assert.equal(KU.reach(s, 0, 0.5), true);
  assert.equal(s.hands[0].x, KU.W / 2);
  KU.reach(s, 0, -3);
  assert.equal(s.hands[0].x, s.r, 'the left edge holds it');
  KU.reach(s, 0, 7);
  assert.ok(Math.abs(s.hands[0].x - (KU.W - s.r)) < 1e-9, 'and so does the right');
  assert.ok(KU.handSize(2) > KU.handSize(8) && KU.handSize(8) > KU.handSize(16) && KU.handSize(16) >= 0.3, 'big hands in a small room, never tiny ones');
});

test('keep it up: the nearest hand under a falling balloon bounces it up, and the bounce is that hand\'s', () => {
  const s = emptyGame(3), b = { x: 5, y: 6, vx: 0, vy: 1 };
  s.balloons.push(b);
  s.hands[0].x = 5.2; s.hands[1].x = 4.5; s.hands[2].x = 12;
  let e = { bounced: [] }, lowest = 0;
  for (let k = 0; k < 300 && !e.bounced.length; k++) { e = KU.step(s, DT, mid); lowest = Math.max(lowest, b.y); assert.ok(b.vy <= KU.FALL + 1e-12, 'a balloon drifts: never faster than this'); }
  assert.deepEqual(e.bounced, [0], 'two hands touch it: the nearer one bounces it');
  assert.deepEqual(s.hands.map((hand) => hand.n), [1, 0, 0]);
  assert.equal(b.vy, -KU.UP);
  assert.ok(b.vx < 0 && b.vx > -KU.SIDE, 'hit with the right half of the balloon over the hand\'s left: it goes off to the left');
  assert.ok(lowest + KU.BALLOON < KU.H && s.lives === KU.LIVES, 'it never reached the floor');
  let top = b.y;
  for (let k = 0; k < 600 && b.vy < 0; k++) { e = KU.step(s, DT, mid); top = b.y; assert.deepEqual(e.bounced, [], 'a balloon on its way up passes a hand'); }
  assert.ok(lowest - top > 3 && top > KU.BALLOON, `up ${lowest - top} units, and not out of the top`);
  assert.equal(KU.total(s), 1);
});

test('keep it up: a hand rests for a second after a bounce, and the next balloon is the next hand\'s', () => {
  const s = emptyGame(2);
  const drop = () => { const b = { x: 5, y: KU.HAND_Y - 0.6, vx: 0, vy: 1 }; s.balloons.push(b); return b; };
  s.hands[0].x = 5.2; s.hands[1].x = 4.5;
  drop();
  assert.deepEqual(KU.step(s, DT, mid).bounced, [0]);
  drop();
  assert.deepEqual(KU.step(s, DT, mid).bounced, [1], 'the nearer hand rests');
  const third = drop();
  assert.deepEqual(KU.step(s, DT, mid).bounced, [], 'both rest: nobody has it');
  third.y = 2;
  for (let k = 0; k < 57; k++) assert.deepEqual(KU.step(s, DT, mid).bounced, []);
  assert.ok(s.hands[0].rest > 0, 'still resting just under a second after its bounce');
  for (let k = 0; k < 4; k++) KU.step(s, DT, mid);
  assert.deepEqual(s.hands.map((hand) => hand.rest), [0, 0]);
  Object.assign(third, { x: 5, y: KU.HAND_Y - 0.6 });
  assert.deepEqual(KU.step(s, DT, mid).bounced, [0], 'rested: it bounces again');
  assert.deepEqual(s.hands.map((hand) => hand.n), [2, 1]);
});

test('keep it up: a balloon that lands costs a life and another comes in over the top; the last life ends the game', () => {
  const s = emptyGame(2);
  s.hands[0].x = 1; s.hands[1].x = 15;
  s.balloons.push({ x: 8, y: 7.5, vx: 0, vy: 2 });
  let landed = 0, steps = 0;
  while (!KU.over(s)) {
    const e = KU.step(s, DT, mid);
    assert.deepEqual(e.bounced, []);
    if (e.landed) { landed += e.landed; assert.equal(s.lives, KU.LIVES - landed); assert.ok(s.balloons[0].y < 0 && s.balloons.length === 1, 'the same one, from the top again'); }
    assert.ok(++steps < 60 * 30);
  }
  assert.equal(landed, KU.LIVES);
  assert.ok(s.t < 20 && s.lives === 0);
  s.balloons[0].y = KU.H; // one more lands in the very last step: no life under none
  KU.step(s, DT, mid);
  assert.equal(s.lives, 0);
});

test('keep it up: one balloon at first and another every 12 s, more at a time in a big room, and all of them stay between the walls', () => {
  assert.deepEqual([1, 2, 4, 5, 8, 9, 12, 13, 16].map(KU.batch), [1, 1, 1, 2, 2, 3, 3, 4, 4]);
  for (const n of [2, 16]) {
    const rnd = seeded(n), s = KU.newGame(n, 60);
    s.lives = 1e9; // nobody plays: only the balloons are looked at
    for (let k = 0; k < 60 * 60 - 2; k++) {
      const before = s.balloons.length, e = KU.step(s, DT, rnd);
      assert.equal(s.balloons.length - before, e.added);
      assert.equal(s.balloons.length, KU.batch(n) * (1 + Math.floor(s.t / KU.EVERY)));
      assert.ok(s.balloons.every((b) => b.x >= KU.BALLOON && b.x <= KU.W - KU.BALLOON && b.y + KU.BALLOON < KU.H && b.vy <= KU.FALL));
    }
    assert.equal(s.balloons.length, KU.batch(n) * 5);
  }
});

test('keep it up: the game ends when its time is up, and the order is by each player\'s own bounces', () => {
  const s = emptyGame(5);
  s.limit = 1;
  [4, 9, 0, 4, 2].forEach((n, who) => { s.hands[who].n = n; });
  for (let k = 0; k < 59; k++) KU.step(s, DT, mid);
  assert.equal(KU.over(s), false);
  KU.step(s, DT, mid); KU.step(s, DT, mid);
  assert.equal(KU.over(s), true);
  assert.equal(KU.total(s), 19);
  assert.deepEqual(KU.order(s), [[1], [0, 3], [4], [2]]);
});

test('keep it up: whole games with hands that wander end by themselves, with everyone in the order', () => {
  for (const [n, limit] of [[2, KU.LIMIT], [3, KU.LIMIT], [16, KU.LIMIT], [16, 8]]) {
    const rnd = seeded(60 + n);
    wholeGame(n, 1, () => {
      const s = KU.newGame(n, limit);
      for (let steps = 0; !KU.over(s); steps++) {
        for (let who = 0; who < n; who++) if (rnd() < 0.1) KU.reach(s, who, rnd() * 1.2 - 0.1);
        KU.step(s, DT, rnd);
        assert.ok(steps < limit * 60 + 5, 'the game ends by itself');
      }
      assert.ok(s.t <= limit + DT * 2 && KU.total(s) > 0);
      return KU.order(s);
    });
  }
  // Hands that go to the lowest balloon keep a small game going much longer than hands that stand still.
  const play = (chase) => {
    const rnd = seeded(9), s = KU.newGame(4);
    while (!KU.over(s)) {
      if (chase) s.hands.forEach((hand, who) => {
        const mine = s.balloons.filter((b, k) => b.vy > 0 && k % 4 === who).sort((a, b) => b.y - a.y)[0];
        if (mine) KU.reach(s, who, (mine.x - s.r) / (KU.W - s.r * 2));
      });
      KU.step(s, DT, rnd);
    }
    return s;
  };
  const still = play(false), keen = play(true);
  assert.ok(still.t < 40, `hands that stand still lose in ${still.t} s`);
  assert.ok(keen.t > still.t * 2 && KU.total(keen) > 30, `hands that chase last ${keen.t} s and make ${KU.total(keen)} bounces`);
});
