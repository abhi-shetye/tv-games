// Batch G of version 9: the two side views with gravity, Rising Tide and Head Volley.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as RT from '../games/rising-tide/rules.js';
import * as HV from '../games/head-volley/rules.js';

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

// ---------- Rising Tide ----------

test('rising tide: the stick and the Jump button refuse what is not theirs', () => {
  const s = RT.newRound(2, 0, seeded(1));
  for (const bad of [NaN, Infinity, '1', null, undefined, [1], {}]) assert.equal(RT.steer(s, 0, bad), false, `stick ${String(bad)}`);
  assert.equal(s.pieces[0].sx, 0, 'a bad stick changes nothing');
  assert.equal(RT.steer(s, 2, 1), false, 'no such player');
  assert.equal(RT.steer(s, -1, 1), false);
  assert.equal(RT.steer(s, 0, 7), true);
  assert.equal(s.pieces[0].sx, 1, 'a stick cannot be pushed past full tilt');
  assert.equal(RT.steer(s, 0, -7), true);
  assert.equal(s.pieces[0].sx, -1);
  assert.equal(RT.jump(s, 5), false, 'no such player');
  assert.equal(RT.jump(s, undefined), false);
  s.pieces[1].alive = false;
  assert.equal(RT.jump(s, 1), false, 'a piece that is out does not jump');
  assert.equal(RT.jump(s, 0), true);
});

test('rising tide: a jump clears about 2.2 units, lands on a ledge from above and passes through one from below', () => {
  const s = RT.newRound(1, 0, seeded(2)), p = s.pieces[0];
  const floor = s.ledges[0], above = { x: 0, y: floor.y - 1.5, w: RT.W }; // a second long ledge, one row up
  s.ledges = [floor, above];
  RT.step(s, DT, seeded(3));
  assert.equal(p.on, floor, 'it stands on the ledge it started on');
  assert.ok(Math.abs(p.y + RT.BODY - floor.y) < 1e-9, 'and rides it down');
  const from = p.y;
  let peak = from, jumped = 0;
  RT.jump(s, 0);
  for (let k = 0; k < 120 && (k < 2 || !p.on); k++) {
    jumped += RT.step(s, DT, seeded(3)).jumped.length;
    peak = Math.min(peak, p.y);
  }
  assert.equal(jumped, 1, 'one press is one jump');
  assert.ok(from - peak > 2 && from - peak < 2.4, `the jump clears about 2.2 units: ${from - peak}`);
  assert.equal(p.on, above, 'up through the ledge above, and down onto it');
  assert.equal(p.alive, true);
  // Off the end of a ledge: it falls. A jump pressed just after the end still counts, and one pressed in the air does not.
  s.ledges = [{ x: 0, y: p.y + RT.BODY, w: 4 }];
  Object.assign(p, { x: 3.9, on: s.ledges[0] });
  RT.steer(s, 0, 1);
  let steps = 0;
  while (p.on && steps++ < 60) RT.step(s, DT, seeded(3));
  assert.equal(p.on, null, 'it walks off the end');
  RT.jump(s, 0);
  assert.equal(RT.step(s, DT, seeded(3)).jumped.length, 1, 'a jump a moment after the end of the ledge still counts');
  for (let k = 0; k < 20; k++) RT.step(s, DT, seeded(3));
  RT.jump(s, 0);
  let late = 0;
  for (let k = 0; k < 20; k++) late += RT.step(s, DT, seeded(3)).jumped.length;
  assert.equal(late, 0, 'there is no jump in the air');
});

test('rising tide: the ledges fall faster and faster, new rows come in at the top, and the sea puts a piece out', () => {
  assert.ok(RT.fall(0) < 0.6 && RT.fall(30) > RT.fall(0) * 3 && RT.fall(60) > 2.5, 'slowly at first and then faster');
  const rnd = seeded(4), s = RT.newRound(3, 0, rnd);
  assert.ok(s.pieces.every((p) => p.on === s.ledges[0] && p.y + RT.BODY < RT.SEA - 1), 'everyone starts dry on the long ledge');
  let died = [], when = 0;
  for (let k = 0; k < 60 * 20 && !died.length; k++) {
    ({ died } = RT.step(s, DT, rnd));
    when = s.t;
    const top = Math.min(...s.ledges.map((l) => l.y));
    assert.ok(top <= 0 && s.ledges.length < 40, 'there is always a row at the top, and ledges under the sea are gone');
    assert.ok(s.ledges.every((l) => l.x >= 0 && l.x + l.w <= RT.W + 1e-9 && l.w >= 1), 'every ledge is inside the field');
  }
  assert.deepEqual(died, [0, 1, 2], 'nobody moved: the long ledge took all three into the sea in the same step');
  assert.ok(when > 2.5 && when < 6, `after a few seconds: ${when}`);
  assert.ok(s.pieces.every((p) => !p.alive && Math.abs(p.y + RT.BODY - RT.SEA) < 0.1));
  assert.equal(RT.over(s, 75), true);
  assert.deepEqual(RT.order(s), [[0, 1, 2]], 'out in the same step: they share');
  const x = s.pieces.map((p) => p.x);
  RT.steer(s, 0, 1); RT.step(s, DT, rnd);
  assert.deepEqual(s.pieces.map((p) => p.x), x, 'a piece that is out does not move');
});

test('rising tide: pieces shove each other sideways, and the last one dry wins', () => {
  const s = RT.newRound(2, 0, seeded(5)), [a, b] = s.pieces;
  s.ledges = [{ x: 4, y: 6, w: 4 }];
  Object.assign(a, { x: 5, on: s.ledges[0] });
  Object.assign(b, { x: 6, on: s.ledges[0] });
  RT.steer(s, 0, 1);
  for (let k = 0; k < 400 && b.alive; k++) {
    RT.step(s, DT, () => 0.5);
    if (a.on && b.on) assert.ok(Math.abs(a.x - b.x) >= RT.BODY * 2 - 1e-6, 'side by side on a ledge they do not overlap');
    if (a.on && a.x > 7.6) RT.steer(s, 0, 0); // the one who shoves stops at the end of the ledge
  }
  assert.equal(b.alive, false, 'the piece that stood still was shoved off the ledge and into the sea');
  assert.equal(a.alive, true);
  assert.equal(RT.over(s, 75), true, 'one piece left: the round is over');
  assert.deepEqual(RT.order(s), [[0], [1]]);
  const t = RT.newRound(3, 0, seeded(5));
  assert.equal(RT.over(t, 75), false);
  t.t = 75;
  assert.equal(RT.over(t, 75), true, 'the time limit ends a round that nobody has lost');
  assert.deepEqual(RT.order(t), [[0, 1, 2]]);
});

// A player who climbs with care: on a ledge it picks the nearest ledge of the row above, jumps when that is
// within reach, and steers for it in the air.
function climber() {
  const goal = [];
  return (s, who) => {
    const p = s.pieces[who];
    if (!p.alive) return;
    if (p.on) {
      goal[who] = s.ledges.filter((l) => l.y < p.on.y - 0.5 && l.y > p.on.y - 2 && l.y > RT.BODY * 2 + 0.3)
        .map((l) => ({ l, far: Math.max(l.x - p.x, p.x - l.x - l.w, 0) })).sort((m, n) => m.far - n.far)[0];
      if (goal[who] && goal[who].far < 2) RT.jump(s, who);
    }
    const l = goal[who]?.l;
    RT.steer(s, who, l ? Math.max(-1, Math.min(1, (l.x + l.w / 2 - p.x) * 3)) : 0);
  };
}

test('rising tide: a careful climber stays dry for a good while, and nobody outlasts the slide', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const rnd = seeded(seed), s = RT.newRound(1, 0, rnd), p = s.pieces[0], bot = climber();
    while (p.alive && s.t < 75) { bot(s, 0); RT.step(s, DT, rnd); }
    assert.ok(p.outAt > 30, `seed ${seed}: the climber stayed dry for ${p.outAt.toFixed(1)} s`);
    assert.ok(!p.alive && p.outAt < 60, `seed ${seed}: the ledges got too fast for anyone at ${p.outAt.toFixed(1)} s`);
  }
  // Eight climbers at once get in each other's way, and still one of them is the last.
  const rnd = seeded(11), s = RT.newRound(8, 0, rnd), bot = climber();
  while (!RT.over(s, 75)) { for (let who = 0; who < 8; who++) bot(s, who); RT.step(s, DT, rnd); }
  assert.ok(s.t > 20 && s.t < 60, `eight climbers: the round ended at ${s.t.toFixed(1)} s`);
  everyone(RT.order(s), 8);
});

test('rising tide: whole games with random thumbs end by themselves, and the quick round within 10 seconds', () => {
  for (const [n, from, limit, rounds] of [[2, 0, 75, 3], [8, 0, 75, 3], [5, 0, 75, 3], [2, 40, 48, 1], [8, 40, 48, 1]]) {
    const rnd = seeded(n * 7 + from);
    wholeGame(n, rounds, () => {
      const s = RT.newRound(n, from, rnd);
      let steps = 0;
      while (!RT.over(s, limit)) {
        for (let who = 0; who < n; who++) {
          if (rnd() < 0.1) RT.steer(s, who, rnd() * 2 - 1);
          if (rnd() < 0.05) RT.jump(s, who);
        }
        const { died } = RT.step(s, DT, rnd);
        for (const who of died) assert.equal(s.pieces[who].alive, false);
        assert.ok(s.pieces.every((p) => p.x >= RT.BODY - 1e-9 && p.x <= RT.W - RT.BODY + 1e-9 && p.y >= RT.BODY - 1e-9 && (!p.alive || p.y + RT.BODY < RT.SEA)), 'every piece is in the field, and a live one is dry');
        assert.ok(++steps <= (limit - from) * 60 + 1, 'the round ends by its time limit at the latest');
      }
      if (from) assert.ok(s.t - from <= 8 + DT, 'the quick round is over within 8 seconds');
      return RT.order(s);
    });
  }
  // Nobody touches a phone: the round still ends, and soon.
  const s = RT.newRound(4, 0, seeded(9));
  while (!RT.over(s, 75)) RT.step(s, DT, seeded(9));
  assert.ok(s.t < 6);
  everyone(RT.order(s), 4);
});

// ---------- Head Volley ----------

// A match of two with the heads out of the way and the ball in play at once, at (x, y) with this speed each way.
function court(x, y, vx = 0, vy = 0) {
  const s = HV.newRound([0, 1], () => 0);
  s.wait = 0;
  s.heads[0].x = 1; s.heads[1].x = 15;
  Object.assign(s.ball, { x, y, vx, vy });
  return s;
}

test('head volley: the stick and the Jump button refuse what is not theirs', () => {
  const s = HV.newRound([0, 1], seeded(1));
  for (const bad of [NaN, Infinity, '1', null, undefined, [1], {}]) assert.equal(HV.steer(s, 0, bad), false, `stick ${String(bad)}`);
  assert.equal(s.heads[0].sx, 0, 'a bad stick changes nothing');
  assert.equal(HV.steer(s, 2, 1), false, 'no such player');
  assert.equal(HV.steer(s, -1, 1), false);
  assert.equal(HV.steer(s, 1, -9), true);
  assert.equal(s.heads[1].sx, -1, 'a stick cannot be pushed past full tilt');
  assert.equal(HV.jump(s, 2), false, 'no such player');
  assert.equal(HV.jump(s, 'x'), false);
  assert.equal(HV.jump(s, 0), true);
});

test('head volley: a head stays on its own side and on the floor, jumps about 2 units, and the smaller team has the edge', () => {
  const s = HV.newRound([0, 0, 1], () => 0), [a, b, c] = s.heads;
  s.wait = 1e9; // no ball in this test
  assert.ok(a.x < b.x && b.x < HV.NET_X && c.x > HV.NET_X, 'the Cream team on the left, the Red team on the right');
  assert.ok(a.r === HV.HEAD && c.r > a.r && c.r <= HV.HEAD * 1.3 && c.speed > a.speed, 'the team with a player less is a little quicker and bigger');
  assert.ok(s.heads.every((h) => h.y === HV.FLOOR - h.r), 'everyone starts on the floor');
  HV.steer(s, 0, 1); HV.steer(s, 1, 1); HV.steer(s, 2, -1);
  for (let k = 0; k < 300; k++) HV.step(s, DT);
  assert.ok(Math.abs(b.x - (HV.NET_X - HV.NET_R - b.r)) < 1e-9 && Math.abs(c.x - (HV.NET_X + HV.NET_R + c.r)) < 1e-9, 'the net stops a head on each side');
  assert.ok(b.x - a.x > a.r + b.r - 0.1, 'team-mates do not stand in each other');
  HV.steer(s, 0, -1); HV.steer(s, 1, -1); HV.steer(s, 2, 1);
  for (let k = 0; k < 300; k++) HV.step(s, DT);
  assert.ok(Math.abs(a.x - a.r) < 1e-9 && Math.abs(c.x - (HV.W - c.r)) < 1e-9, 'and so do the walls');
  const floor = b.y;
  let top = floor;
  HV.jump(s, 1);
  for (let k = 0; k < 40; k++) { HV.step(s, DT); top = Math.min(top, b.y); }
  assert.ok(floor - top > 1.8 && floor - top < 2.3, `a jump is about 2 units: ${floor - top}`);
  assert.ok(top - b.r < HV.NET_TOP, 'which takes the top of a head over the net');
  assert.ok(b.y < floor, 'still in the air');
  HV.jump(s, 1); // pressed in the air, a long way up: it is not kept
  for (let k = 0; k < 60; k++) HV.step(s, DT);
  assert.equal(b.y, floor, 'it comes down and stays down');
  HV.jump(s, 1);
  HV.step(s, DT); HV.step(s, DT);
  assert.ok(b.y < floor, 'a press on the floor is a jump at once');
});

test('head volley: a ball that lands is a point for the other team, and the next ball drops above the team that scored', () => {
  const s = HV.newRound([0, 1], () => 0); // the first ball goes to the Cream team
  assert.deepEqual([s.ball.x, s.ball.y, s.wait], [HV.W / 4, HV.SERVE_Y, HV.SERVE_WAIT]);
  s.heads[0].x = 1; // not under it
  let point = -1, hung = 0;
  while (point < 0) {
    const y = s.ball.y;
    ({ point } = HV.step(s, DT));
    if (s.ball.y === y) hung += DT;
  }
  assert.ok(Math.abs(hung - HV.SERVE_WAIT) < 0.05, `the new ball hangs for a moment: ${hung}`);
  assert.equal(point, 1, 'it landed on the Cream floor: a point for the Red team');
  assert.deepEqual(s.score, [0, 1]);
  assert.deepEqual([s.ball.x, s.ball.y, s.ball.vx, s.ball.vy], [HV.W * 0.75, HV.SERVE_Y, 0, 0], 'the next ball is above the Red team');
  assert.ok(s.wait > 0, 'and hangs there first');
  s.heads[1].x = 15;
  point = -1;
  while (point < 0) ({ point } = HV.step(s, DT));
  assert.equal(point, 0, 'and the other way round');
  assert.deepEqual(s.score, [1, 1]);
  assert.equal(s.ball.x, HV.W / 4);
});

// Drop a ball from the serve height on a head of the Cream team that stands at headX. Returns what came of it.
function header(headX, ballX, jumps, mirror = false) {
  const s = HV.newRound([0, 1], () => 0), h = s.heads[mirror ? 1 : 0], flip = (x) => (mirror ? HV.W - x : x);
  s.wait = 0;
  s.heads[mirror ? 0 : 1].x = mirror ? 1 : 15; // the other head is out of the way
  h.x = flip(headX); s.ball.x = flip(ballX);
  const out = { point: -1, crossed: false, first: null, landed: 0 };
  for (let k = 0; k < 900 && out.point < 0; k++) {
    if (jumps && !h.hits && s.ball.vy > 0 && h.y - s.ball.y < 2.3) HV.jump(s, mirror ? 1 : 0);
    const x = s.ball.x, { point, headed } = HV.step(s, DT);
    if (headed.length && !out.first) out.first = { vx: s.ball.vx * (mirror ? -1 : 1), vy: s.ball.vy, speed: Math.hypot(s.ball.vx, s.ball.vy) };
    if (point < 0 && flip(s.ball.x) > HV.NET_X) out.crossed = true;
    if (point >= 0) { out.point = mirror ? 1 - point : point; out.landed = flip(x); }
  }
  return out;
}

test('head volley: a head under the ball sends it up, a head behind it sends it over the net, and a still head loses it', () => {
  const still = header(4, 4, false);
  assert.ok(still.first.vy < -7 && still.first.vx > 0.5 && still.first.vx < 2, `dead centre: up, and a little toward the net: ${JSON.stringify(still.first)}`);
  assert.ok(Math.abs(still.first.speed - HV.POP) < 1e-6, 'a head that stands gives it the least speed');
  assert.deepEqual([still.point, still.crossed], [1, false], 'the ball left the head and landed on its own side: nobody can keep a ball by standing still');
  assert.ok(still.landed > 5 && still.landed < HV.NET_X);
  const behind = header(4, 4.3, false);
  assert.ok(behind.first.vx > 2.5, 'a little behind the ball: forward');
  assert.deepEqual([behind.point, behind.crossed], [0, true], 'over the net and down on the other side: a point');
  const jumped = header(3, 3.3, true);
  assert.ok(jumped.first.speed > HV.POP + 1 && jumped.first.speed <= HV.MAX + 1e-9, `a jump adds to it, up to the most a head can give: ${jumped.first.speed}`);
  assert.deepEqual([jumped.point, jumped.crossed], [0, true], 'a jump sends it over from further back');
  for (const [headX, ballX, jumps] of [[4, 4, false], [4, 4.3, false], [3, 3.3, true]]) {
    const a = header(headX, ballX, jumps), b = header(headX, ballX, jumps, true);
    assert.ok(Math.abs(a.first.vx - b.first.vx) < 1e-6 && a.point === b.point && Math.abs(a.landed - b.landed) < 1e-6, 'the Red team plays the same game the other way round');
  }
});

test('head volley: the ball bounces off the walls, the top and the net, and never goes through the net', () => {
  let s = court(6, 7, 9, -1), bounced = false; // at the net, below its top
  for (let k = 0; k < 25; k++) { bounced = HV.step(s, DT).bounced || bounced; assert.ok(s.ball.x < HV.NET_X); }
  assert.ok(bounced && s.ball.vx < 0, 'the net sends it back');
  s = court(6, 4, 9, -3); // over the top
  for (let k = 0; k < 40; k++) assert.equal(HV.step(s, DT).point, -1);
  assert.ok(s.ball.x > HV.NET_X + 2, 'over the net it flies on');
  s = court(1, 2, -9, -9); // into the top left corner
  bounced = false;
  for (let k = 0; k < 30; k++) { bounced = HV.step(s, DT).bounced || bounced; assert.ok(s.ball.x >= HV.BALL && s.ball.y >= HV.BALL); }
  assert.ok(bounced && s.ball.vx > 0 && s.ball.vy > 0, 'the wall and the top send it back');
  s = court(15, 3, 9, 0);
  for (let k = 0; k < 20; k++) { HV.step(s, DT); assert.ok(s.ball.x <= HV.W - HV.BALL); }
  assert.ok(s.ball.vx < 0, 'and so does the right wall');
  s = court(HV.NET_X, HV.NET_TOP - HV.NET_R - HV.BALL - 0.5, 0, 0); // dropped dead centre on top of the net
  let point = -1;
  for (let k = 0; k < 1200 && point < 0; k++) ({ point } = HV.step(s, DT));
  assert.ok(point >= 0, 'a ball does not stay on top of the net');
  // A head that runs at a ball which lies against the net cannot push it through.
  s = court(7.3, 7.7);
  s.heads[0].x = 6;
  HV.steer(s, 0, 1);
  point = -1;
  for (let k = 0; k < 600 && point < 0; k++) { ({ point } = HV.step(s, DT)); if (point < 0) assert.ok(s.ball.x < HV.NET_X, 'the ball stays on its side of the net'); }
  assert.equal(point, 1, 'it comes down on the side of the head that squeezed it');
});

test('head volley: first to the target wins, time gives the match to the leader, and level is a draw', () => {
  const s = HV.newRound([0, 1, 0, 1], () => 0.9);
  assert.equal(s.ball.x, HV.W * 0.75, 'the first ball can go to either team');
  assert.equal(HV.over(s, 7, 180), false);
  s.score = [7, 3];
  assert.equal(HV.over(s, 7, 180), true);
  assert.deepEqual(HV.order(s), [[0, 2], [1, 3]]);
  s.score = [2, 3];
  assert.equal(HV.over(s, 7, 180), false);
  s.t = 180;
  assert.equal(HV.over(s, 7, 180), true, 'time is up');
  assert.deepEqual(HV.order(s), [[1, 3], [0, 2]], 'the leader wins');
  s.score = [3, 3];
  assert.deepEqual(HV.order(s), [[0, 1, 2, 3]], 'level: everyone shares');
});

test('head volley: whole matches with random thumbs end by themselves, for even and uneven teams', () => {
  for (const [sides, target, limit] of [[[0, 1], 7, 180], [[0, 1, 0, 1, 0, 1], 7, 180], [[0, 0, 0, 1], 7, 180], [[1, 0, 0, 0, 0, 0], 7, 180], [[0, 1], 2, 8], [[0, 0, 1, 1, 1, 1], 2, 8]]) {
    const n = sides.length, rnd = seeded(n * 13 + limit);
    wholeGame(n, 1, () => {
      const s = HV.newRound(sides, rnd);
      let steps = 0, points = 0;
      while (!HV.over(s, target, limit)) {
        for (let who = 0; who < n; who++) {
          if (rnd() < 0.1) HV.steer(s, who, rnd() * 2 - 1);
          if (rnd() < 0.05) HV.jump(s, who);
        }
        if (HV.step(s, DT).point >= 0) points++;
        for (const h of s.heads) {
          const [lo, hi] = h.side ? [HV.NET_X + HV.NET_R + h.r, HV.W - h.r] : [h.r, HV.NET_X - HV.NET_R - h.r];
          assert.ok(h.x >= lo - 1e-9 && h.x <= hi + 1e-9 && h.y <= HV.FLOOR - h.r && h.y > h.r, 'every head is on its own side, between the floor and the top');
        }
        const b = s.ball;
        assert.ok(b.x >= HV.BALL && b.x <= HV.W - HV.BALL && b.y >= HV.BALL && b.y + HV.BALL < HV.FLOOR && Math.hypot(b.vx, b.vy) < 30, 'the ball is in the field');
        assert.ok(++steps <= limit * 60 + 1, 'the match ends by its time limit at the latest');
      }
      assert.equal(s.score[0] + s.score[1], points);
      assert.ok(Math.max(...s.score) <= target);
      const order = HV.order(s);
      if (order.length === 1) assert.equal(s.score[0], s.score[1], 'one group only for a draw');
      else assert.deepEqual(order[0], sides.flatMap((side, who) => (side === (s.score[0] > s.score[1] ? 0 : 1) ? [who] : [])), 'the winners are the whole team with more points');
      return order;
    });
  }
});

test('head volley: a match that nobody plays still moves on, and two players who get under the ball keep a rally going', () => {
  for (const sides of [[0, 1], [0, 0, 1], [0, 0, 0, 1, 1, 1], [0, 0, 0, 0, 0, 1]]) {
    const s = HV.newRound(sides, seeded(3));
    let since = 0;
    while (!HV.over(s, 7, 180)) {
      since = HV.step(s, DT).point < 0 ? since + DT : 0;
      assert.ok(since < 20, 'heads that stand still never keep a ball in the air');
    }
    assert.ok(s.t < 120 && Math.max(...s.score) === 7, `${sides.join('')}: ${s.score} after ${s.t.toFixed(0)} s`);
  }
  // Two players who stand a little behind the ball, and never jump.
  const s = HV.newRound([0, 1], seeded(4));
  let crossings = 0, left = s.ball.x < HV.NET_X, headers = 0;
  while (!HV.over(s, 7, 60)) {
    s.heads.forEach((h, who) => HV.steer(s, who, Math.max(-1, Math.min(1, (s.ball.x - (h.side ? -0.3 : 0.3) - h.x) * 4))));
    const { point, headed } = HV.step(s, DT);
    headers += headed.length;
    if (point < 0 && (s.ball.x < HV.NET_X) !== left) crossings++;
    left = s.ball.x < HV.NET_X;
  }
  assert.ok(crossings >= 10 && headers >= crossings, `the ball went over the net ${crossings} times in a minute`);
  assert.equal(s.heads[0].hits + s.heads[1].hits, headers, 'every head counts its own touches');
});
