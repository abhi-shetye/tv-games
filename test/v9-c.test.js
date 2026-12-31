// The rules of the throwing games of version 9: Dodge Ball, Holi and Seven Stones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as DB from '../games/dodge-ball/rules.js';
import * as HO from '../games/holi/rules.js';
import * as SS from '../games/seven-stones/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const run = (s, step, seconds) => { for (let k = 0; k < seconds / DT; k++) step(s, DT); };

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
}

// One round with phones that send anything at all: a new stick for someone now and then, and the button.
// G: the game's rules, s: its round, press: its button. Returns the order; fails if the round does not end by itself.
function randomRound(G, s, press, rnd, limit) {
  for (let k = 0; k <= (limit + 1) / DT; k++) {
    const who = Math.floor(rnd() * s.players.length);
    if (rnd() < 0.2) G.steer(s, who, rnd() * 2 - 1, rnd() * 2 - 1);
    if (rnd() < 0.1) press(s, who);
    G.step(s, DT);
    const order = G.over(s);
    if (order) return order;
  }
  return assert.fail('the round did not end by itself');
}

// The splits every team game must take: one against one, the most players, and uneven teams.
const SPLITS = [[0, 1], [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], [0, 0, 0, 1], [1, 0, 0, 0, 0, 1, 0], [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]];

// ---------- Dodge Ball ----------

// Put a ball in player who's hand.
function give(s, who, k = 0) {
  Object.assign(s.balls[k], { held: who, since: s.t, live: false, vx: 0, vy: 0 });
  s.players[who].ball = k;
}

test('dodge ball: the phones cannot send nonsense', () => {
  const s = DB.newRound([0, 1]);
  assert.equal(DB.steer(s, 0, 'x', 0), false);
  assert.equal(DB.steer(s, 0, NaN, 1), false);
  assert.equal(DB.steer(s, 5, 0, 1), false, 'no such player');
  assert.equal(DB.steer(s, 0, 30, 0), true);
  assert.equal(s.players[0].sx, 1, 'a push past full tilt is full tilt');
  assert.equal(DB.throwBall(s, 0), false, 'nothing in the hand');
  assert.equal(DB.throwBall(s, 7), false);
  assert.equal(DB.throwBall(s, undefined), false);
});

test('dodge ball: three balls on the line, more for many players, and a team in each half', () => {
  assert.equal(DB.newRound([0, 1]).balls.length, 3);
  const s = DB.newRound(SPLITS[1]);
  assert.ok(s.balls.length > 3);
  assert.ok(s.balls.every((b) => b.x === DB.MID && !b.live));
  assert.ok(s.players.every((p) => (p.side ? p.x > DB.MID : p.x < DB.MID)));
});

test('dodge ball: nobody crosses the middle line, and a ball at rest is picked up by walking over it', () => {
  const s = DB.newRound([0, 1]);
  s.players.forEach((p) => { p.y = s.balls[0].y; });
  DB.steer(s, 0, 1, 0);
  DB.steer(s, 1, 1, 0); // the red player walks away from the line
  let picked = [];
  for (let k = 0; k < 4 / DT; k++) picked = picked.concat(DB.step(s, DT).picked);
  assert.deepEqual(picked, [0]);
  assert.equal(s.players[0].ball, 0);
  assert.ok(s.players[0].x <= DB.MID - s.players[0].r + 1e-9, 'cream stays left of the line');
  assert.ok(s.players[1].x <= DB.W - DB.BACK - s.players[1].r + 1e-9, 'and red stays in front of its back line');
});

test('dodge ball: a thrown ball puts an opponent out, behind the other team; a ball off a wall is dead', () => {
  const s = DB.newRound([0, 0, 1, 1]);
  const [a, , c, d] = s.players;
  Object.assign(a, { x: 5, y: 2 });
  Object.assign(c, { x: 11, y: 2 });
  Object.assign(d, { x: 11, y: 7 });
  give(s, 0);
  give(s, 2, 1);
  assert.equal(DB.throwBall(s, 0), true);
  assert.equal(s.balls[0].live, true);
  let out = [];
  for (let k = 0; k < 1 / DT && !out.length; k++) out = DB.step(s, DT).out;
  assert.deepEqual(out, [2]);
  assert.equal(c.out, true);
  assert.ok(c.x < DB.BACK, 'a red player who is out stands behind the cream team');
  assert.equal(c.ball, -1, 'and drops the ball');
  assert.equal(s.balls[1].held, -1);
  assert.equal(s.balls[0].live, false, 'the ball is dead after the hit');
  assert.equal(DB.over(s), null, 'red still has a player in court');

  // The player who is out throws from the back line: over their own team, and at the cream team from behind.
  c.y = 5;
  Object.assign(d, { x: 11, y: 5 });
  Object.assign(a, { x: 5, y: 8 });
  give(s, 2, 2);
  DB.throwBall(s, 2);
  run(s, DB.step, 1);
  assert.equal(d.out, false, 'a ball flies over its own team');
  Object.assign(a, { x: 5, y: 5 });
  give(s, 2, 2);
  DB.throwBall(s, 2);
  run(s, DB.step, 0.6);
  assert.equal(a.out, true, 'hit from behind');
  assert.ok(a.x > DB.W - DB.BACK);

  // Thrown at the top wall first, a ball comes off dead: it does no harm, and the player it rolls to picks it up.
  const s2 = DB.newRound([0, 1]);
  Object.assign(s2.players[1], { x: 11, y: 2.5 });
  Object.assign(s2.balls[0], { x: 11, y: 1.2, vx: 0, vy: -11, live: true, side: 0 });
  run(s2, DB.step, 1);
  assert.equal(s2.players[1].out, false);
  assert.equal(s2.players[1].ball, 0);
});

test('dodge ball: a ball leaves the hand by itself, and a ball that lies still rolls to the line', () => {
  const s = DB.newRound([0, 1]);
  give(s, 0);
  let thrown = [];
  for (let k = 0; k < (DB.HOLD + 0.1) / DT; k++) thrown = thrown.concat(DB.step(s, DT).thrown);
  assert.deepEqual(thrown, [0]);
  assert.equal(s.players[0].ball, -1);

  const s2 = DB.newRound([0, 1]);
  Object.assign(s2.balls[0], { x: 15.5, y: 0.5 }); // behind the red team, where nobody is
  run(s2, DB.step, DB.IDLE * 4 + 6);
  assert.ok(Math.abs(s2.balls[0].x - DB.MID) < 0.2, `it lies at ${s2.balls[0].x}`);
});

test('dodge ball: the round ends when a side is empty, or at the limit for the bigger share left', () => {
  const s = DB.newRound([0, 0, 1], 5);
  assert.equal(DB.over(s), null);
  s.t = 5;
  assert.deepEqual(DB.over(s), [[0, 1, 2]], 'everyone still in: shared, also 2 against 1');
  s.players[0].out = true;
  assert.deepEqual(DB.over(s), [[2], [0, 1]], 'half of cream against all of red');
  s.t = 1;
  assert.equal(DB.over(s), null);
  s.players[2].out = true;
  assert.deepEqual(DB.over(s), [[0, 1], [2]], 'red has nobody left');
});

test('dodge ball: whole games with random phones end by themselves', () => {
  for (const [k, sides] of SPLITS.entries()) {
    const rnd = seeded(k + 1);
    wholeGame(sides.length, 5, () => randomRound(DB, DB.newRound(sides), DB.throwBall, rnd, DB.LIMIT));
    everyone(randomRound(DB, DB.newRound(sides, 8), DB.throwBall, rnd, 8), sides.length); // the quick game
  }
});

// ---------- Holi ----------

const painted = (s, side) => s.tiles.filter((v) => v === side).length;

test('holi: the phones cannot send nonsense, and three balloons are all a player has', () => {
  const s = HO.newRound([0, 1]);
  assert.equal(HO.steer(s, 0, 'x', 0), false);
  assert.equal(HO.steer(s, 0, 0, Infinity), false);
  assert.equal(HO.steer(s, 2, 0, 1), false, 'no such player');
  assert.equal(HO.lob(s, 2), false);
  assert.equal(HO.lob(s, undefined), false);
  assert.deepEqual([HO.lob(s, 0), HO.lob(s, 0), HO.lob(s, 0), HO.lob(s, 0)], [true, true, true, false]);
  assert.equal(s.balloons.length, HO.MAX);
});

test('holi: a balloon paints the tiles where it lands and slows the enemies there', () => {
  const s = HO.newRound([0, 0, 1, 1]);
  const [a, b, c, d] = s.players;
  Object.assign(a, { x: 4, y: 4.5 });
  Object.assign(b, { x: 7, y: 4 }); // a team-mate in the splash
  Object.assign(c, { x: 8, y: 5 }); // an enemy in the splash
  Object.assign(d, { x: 12, y: 1 }); // an enemy well away
  assert.equal(HO.lob(s, 0), true);
  run(s, HO.step, HO.FLIGHT - 0.1);
  assert.deepEqual(s.count, [0, 0], 'nothing until it lands');
  let burst = [];
  for (let k = 0; k < 12; k++) burst = burst.concat(HO.step(s, DT).burst);
  assert.equal(burst.length, 1);
  assert.ok(Math.abs(burst[0].x - 7.5) < 1e-9 && burst[0].y === 4.5, 'it lands 3.5 units ahead');
  assert.deepEqual(burst[0].hit, [2]);
  assert.ok(s.count[0] >= 14 && s.count[0] <= 22, `a splash of radius 1.2 is about 18 tiles, not ${s.count[0]}`);
  assert.equal(s.tiles[9 * HO.COLS + 15], 0, 'the tile under the middle of the splash');
  assert.equal(s.tiles[0], -1);
  assert.equal(a.soaked, 1);
  assert.deepEqual([0, 1, 2, 3].map((who) => HO.slow(s, who)), [false, false, true, false]);

  // The soaked enemy walks half as fast as the dry one, for two seconds.
  Object.assign(c, { x: 8, y: 8 });
  Object.assign(d, { x: 8, y: 1 });
  HO.steer(s, 2, 1, 0);
  HO.steer(s, 3, 1, 0);
  run(s, HO.step, 1);
  assert.ok(Math.abs((c.x - 8) / (d.x - 8) - 0.5) < 0.05, `${c.x - 8} against ${d.x - 8}`);
  run(s, HO.step, 1.2);
  assert.equal(HO.slow(s, 2), false);

  // The other team paints over it: the tiles change sides, and the count is always the floor's.
  const before = s.count[0];
  HO.steer(s, 2, -1, 0);
  Object.assign(c, { x: 11, y: 4.5, a: Math.PI });
  HO.steer(s, 2, 0, 0);
  HO.lob(s, 2);
  run(s, HO.step, HO.FLIGHT + 0.1);
  assert.equal(s.count[0], 0, 'the same spot, painted over');
  assert.equal(s.count[1], before);
  assert.deepEqual(s.count, [painted(s, 0), painted(s, 1)]);
});

test('holi: a balloon comes back every 1.5 s, sooner for the smaller team, and never more than three', () => {
  const s = HO.newRound([0, 0, 0, 1]);
  for (let k = 0; k < 3; k++) { HO.lob(s, 0); HO.lob(s, 3); }
  run(s, HO.step, HO.REFILL + 0.05);
  assert.equal(s.players[0].have, 1);
  assert.equal(s.players[3].have, 3, 'one against three: three times as fast');
  run(s, HO.step, HO.REFILL * 4);
  assert.equal(s.players[0].have, HO.MAX);
  assert.equal(s.players[1].have, HO.MAX);
});

test('holi: the team with more tiles wins when the time is up', () => {
  const s = HO.newRound([0, 1, 1], 3);
  assert.equal(HO.over(s), null);
  s.t = 3;
  assert.deepEqual(HO.over(s), [[0, 1, 2]], 'no tiles each: a draw');
  s.count = [5, 4];
  assert.deepEqual(HO.over(s), [[0], [1, 2]]);
  s.count = [5, 40];
  assert.deepEqual(HO.over(s), [[1, 2], [0]]);
});

test('holi: whole games with random phones end by themselves', () => {
  for (const [k, sides] of SPLITS.entries()) {
    const rnd = seeded(k + 11);
    let s = null;
    wholeGame(sides.length, 1, () => randomRound(HO, s = HO.newRound(sides), HO.lob, rnd, HO.LIMIT));
    assert.deepEqual(s.count, [painted(s, 0), painted(s, 1)]);
    assert.ok(s.count[0] + s.count[1] > 50, 'the floor got painted');
    assert.ok(s.players.every((p) => p.x >= 0 && p.x <= HO.W && p.y >= 0 && p.y <= HO.H));
    everyone(randomRound(HO, HO.newRound(sides, 8), HO.lob, rnd, 8), sides.length); // the quick game
  }
});

// ---------- Seven Stones ----------

// Put the ball in a defender's hand.
const hand = (s, who) => Object.assign(s.ball, { held: who, since: s.t, live: false, vx: 0, vy: 0 });
const centre = (p) => Object.assign(p, { x: SS.CX, y: SS.CY });

test('seven stones: the phones cannot send nonsense, and only the player with the ball throws', () => {
  const s = SS.newRound([0, 1], 0);
  assert.equal(SS.steer(s, 0, 'x', 0), false);
  assert.equal(SS.steer(s, 0, 0, NaN), false);
  assert.equal(SS.steer(s, 2, 0, 1), false, 'no such player');
  assert.equal(SS.throwBall(s, 1), false, 'the ball is on the floor');
  hand(s, 1);
  assert.equal(SS.throwBall(s, 0), false, 'a builder has no ball');
  assert.equal(SS.throwBall(s, 5), false);
  assert.equal(SS.throwBall(s, undefined), false);
  assert.equal(SS.throwBall(s, 1), true);
  assert.equal(SS.throwBall(s, 1), false, 'it is gone');
});

test('seven stones: the teams build in turn, and the ball starts in front of the defenders', () => {
  assert.deepEqual([1, 2, 3, 4].map(SS.builderOf), [0, 1, 0, 1]);
  const s = SS.newRound([0, 1, 0, 1], 1);
  assert.deepEqual(s.players.map((p) => p.builds), [false, true, false, true]);
  assert.ok(s.ball.x < SS.CX, 'cream defends, at the left');
  assert.ok(SS.newRound([0, 1], 0).ball.x > SS.CX);
});

test('seven stones: a builder in the ring lays a stone a second, two are twice as fast, and seven win the round', () => {
  const s = SS.newRound([0, 1], 0);
  let laid = 0;
  const play = (round, seconds) => { for (let k = 0; k < seconds / DT; k++) laid += SS.step(round, DT).laid; };
  play(s, 2);
  assert.equal(s.stones, 0, 'nobody in the ring');
  centre(s.players[0]);
  play(s, 3.05);
  assert.equal(laid, 3);
  assert.equal(SS.over(s), null);
  play(s, 4);
  assert.equal(s.stones, SS.STONES);
  assert.equal(laid, SS.STONES);
  assert.deepEqual(SS.over(s), [[0], [1]]);

  const two = SS.newRound([0, 0, 1, 1], 0);
  centre(two.players[0]);
  run(two, SS.step, 2);
  const alone = two.stones;
  Object.assign(two.players[1], { x: SS.CX, y: SS.CY + 0.9 });
  run(two, SS.step, 2);
  assert.ok(Math.abs((two.stones - alone) / alone - 2) < 0.01, `${alone} alone, then ${two.stones - alone} together`);

  // Uneven teams: the smaller team builds a little faster, and the bigger one a little slower against it.
  assert.ok(SS.newRound([0, 0, 0, 1], 1).pace > 1);
  assert.ok(SS.newRound([0, 0, 0, 1], 0).pace * 3 < 1);
});

test('seven stones: a defender with the ball only turns; a hit puts a builder out, and no builders left ends the round', () => {
  const s = SS.newRound([0, 1], 0);
  const [a, d] = s.players;
  SS.steer(s, 1, -1, 0);
  let got = -1;
  for (let k = 0; k < 2 / DT && got < 0; k++) got = SS.step(s, DT).got;
  assert.equal(got, 1, 'the defender walks onto the ball');
  const at = d.x;
  run(s, SS.step, 0.5);
  assert.equal(d.x, at, 'and cannot walk with it');
  SS.steer(s, 1, 0, 1);
  SS.step(s, DT);
  assert.ok(Math.abs(d.a - Math.PI / 2) < 1e-9 && d.x === at, 'but turns');
  Object.assign(a, { x: d.x, y: d.y + 3 });
  assert.equal(SS.throwBall(s, 1), true);
  let out = -1;
  for (let k = 0; k < 1 / DT && out < 0; k++) out = SS.step(s, DT).out;
  assert.equal(out, 0);
  assert.equal(s.ball.live, false);
  assert.deepEqual(SS.over(s), [[1], [0]]);
  SS.steer(s, 0, 1, 0);
  const ax = a.x;
  run(s, SS.step, 0.5);
  assert.equal(a.x, ax, 'a builder who is out stands still');
});

test('seven stones: the ball is dead after a bounce, flies over the defenders, and they stay outside the guard line', () => {
  const s = SS.newRound([0, 1], 0);
  Object.assign(s.players[0], { x: 5, y: 2.5 });
  Object.assign(s.ball, { x: 5, y: 1.2, vx: 0, vy: -10, live: true, by: 1 });
  run(s, SS.step, 1);
  assert.equal(s.players[0].out, false, 'off the wall it does no harm');
  assert.equal(s.ball.live, false);
  assert.equal(s.ball.held, -1, 'and a builder cannot pick it up');

  const over = SS.newRound([0, 1, 1], 0);
  Object.assign(over.players[1], { x: 12, y: 2, a: Math.PI });
  Object.assign(over.players[2], { x: 6, y: 2 });
  hand(over, 1);
  SS.throwBall(over, 1);
  run(over, SS.step, 0.75);
  assert.ok(over.ball.x < 6 && over.ball.live && over.ball.held < 0, 'a flying ball is not caught by a team-mate');
  run(over, SS.step, 3);
  assert.equal(over.ball.live, false);
  Object.assign(over.players[2], { x: over.ball.x, y: over.ball.y });
  assert.equal(SS.step(over, DT).got, 2, 'any defender picks up the dead ball');

  const guard = SS.newRound([0, 1], 0);
  Object.assign(guard.players[1], { x: SS.CX + 5, y: SS.CY });
  Object.assign(guard.ball, { x: SS.CX - 0.4, y: SS.CY + 0.2 }); // at rest by the pile, where no defender may go
  SS.steer(guard, 1, -1, 0);
  run(guard, SS.step, 3);
  assert.ok(Math.abs(guard.players[1].x - SS.CX - SS.GUARD) < 1e-6, `the defender stands at ${guard.players[1].x}`);
  const far = Math.hypot(guard.ball.x - SS.CX, guard.ball.y - SS.CY);
  assert.ok(far > SS.GUARD && far < SS.GUARD + 0.5 && Math.hypot(guard.ball.vx, guard.ball.vy) < 0.1, `the ball rolls out over the line, to ${far}`);
  SS.steer(guard, 0, 1, 0);
  run(guard, SS.step, 1.4);
  assert.equal(SS.inRing(guard.players[0]), true, 'a builder walks in');
});

test('seven stones: a held ball leaves the hand by itself, and the time limit gives the round to the defenders', () => {
  const s = SS.newRound([0, 1], 0, 6);
  hand(s, 1);
  let thrown = 0;
  for (let k = 0; k < (SS.HOLD + 0.1) / DT; k++) thrown += SS.step(s, DT).thrown;
  assert.equal(thrown, 1);
  assert.equal(SS.over(s), null);
  run(s, SS.step, 2);
  assert.deepEqual(SS.over(s), [[1], [0]]);
});

test('seven stones: whole games with random phones end by themselves', () => {
  for (const [k, sides] of SPLITS.entries()) {
    const rnd = seeded(k + 21);
    wholeGame(sides.length, 4, (round) => randomRound(SS, SS.newRound(sides, SS.builderOf(round)), SS.throwBall, rnd, SS.LIMIT));
    everyone(randomRound(SS, SS.newRound(sides, 0, 8), SS.throwBall, rnd, 8), sides.length); // the quick game
  }
});
