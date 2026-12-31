import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as FW from '../games/four-walls/rules.js';
import * as RF from '../games/rock-fall/rules.js';
import * as TW from '../games/tug-of-war/rules.js';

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

// ---------- Four Walls ----------

// Put the ball in play at once, from (x, y) with this speed each way.
function launch(s, x, y, vx, vy) {
  Object.assign(s.ball, { x, y, vx, vy });
  s.speed = Math.hypot(vx, vy);
  s.wait = 0;
}
// Step until something other than flying happens; returns that step's report.
function untilEvent(s, rnd, steps = 600) {
  for (let k = 0; k < steps; k++) {
    const e = FW.step(s, DT, rnd);
    if (e.hit || e.wall || e.lost >= 0) return e;
  }
  return null;
}

test('four walls: a wall with no player is solid, a paddle sends the ball back faster, and a miss costs a life', () => {
  const rnd = seeded(2), s = FW.newRound(2); // left and right are guarded; top and bottom are solid
  assert.deepEqual(s.lives, [3, 3]);
  launch(s, 0.5, 0.2, 0.2, -0.5);
  let e = untilEvent(s, rnd);
  assert.ok(e.wall && s.ball.vy > 0 && s.ball.y >= FW.BALL - 1e-9, 'the top wall sends it back down');
  launch(s, 0.5, 0.8, 0.2, 0.5);
  e = untilEvent(s, rnd);
  assert.ok(e.wall && s.ball.vy < 0 && s.ball.y <= 1 - FW.BALL + 1e-9, 'and so does the bottom wall');

  launch(s, 0.4, 0.5, -0.6, 0); // straight at the middle of the left paddle
  e = untilEvent(s, rnd);
  assert.ok(e.hit && s.ball.vx > 0, 'the paddle sends it back');
  assert.ok(Math.abs(s.speed - 0.6 * FW.FASTER) < 1e-9 && Math.abs(Math.hypot(s.ball.vx, s.ball.vy) - s.speed) < 1e-9, 'a little faster');
  assert.deepEqual(s.lives, [3, 3]);

  // where it meets the paddle steers it: the end of the paddle sends it off at a sharper angle than the middle
  const slant = (y) => { const t = FW.newRound(2); launch(t, 0.4, y, -0.6, 0); untilEvent(t, rnd); return t.ball.vy / t.ball.vx; };
  assert.ok(slant(0.5 + FW.PAD * 0.9) > slant(0.5 + FW.PAD * 0.4) && slant(0.5 + FW.PAD * 0.4) > 0, 'below the middle: downward, more so near the end');
  assert.ok(slant(0.5 - FW.PAD * 0.9) < slant(0.5 - FW.PAD * 0.4) && slant(0.5 - FW.PAD * 0.4) < 0, 'above the middle: upward');

  FW.slide(s, 0, 1); // the left paddle goes to the bottom of its wall, out of the way
  launch(s, 0.4, 0.3, -0.6, 0);
  while (s.ball.x > FW.GAP) assert.deepEqual(FW.step(s, DT, rnd), { hit: false, wall: false, lost: -1, served: false });
  FW.slide(s, 0, 0.25); // too late: the paddle comes back when the ball is already behind it
  e = untilEvent(s, rnd);
  assert.ok(e.lost === 0 && !e.hit, 'a paddle does not catch a ball that is past it');
  assert.deepEqual(s.lives, [2, 3]);
  assert.deepEqual(s.ball, { x: 0.5, y: 0.5, vx: 0, vy: 0 }, 'the ball is back in the middle, still');
  let served = 0;
  for (let k = 0; k < 59; k++) served += FW.step(s, DT, rnd).served;
  assert.equal(served, 0, 'it waits a second');
  for (let k = 0; k < 2; k++) served += FW.step(s, DT, rnd).served;
  assert.equal(served, 1);
  assert.ok(Math.abs(Math.hypot(s.ball.vx, s.ball.vy) - FW.START) < 1e-9, 'the first serve of a round has the starting speed');
  assert.equal(FW.over(s, 90), false);
});

test('four walls: at top speed the ball cannot jump a paddle or a wall, and it never runs along a wall', () => {
  const rnd = seeded(6);
  // straight at a paddle from every side, at many angles: it always comes back
  for (let w = 0; w < 4; w++) {
    for (let k = 0; k < 40; k++) {
      const s = FW.newRound(4), aim = 0.5 + (rnd() - 0.5) * FW.PAD * 1.8, from = 0.2 + rnd() * 0.6;
      const far = w === 1 || w === 2, to = far ? 1 : 0, len = Math.hypot(to - 0.5, aim - from);
      const vn = ((to - 0.5) / len) * FW.MAX_SPEED, va = ((aim - from) / len) * FW.MAX_SPEED;
      // the paddle stands where the ball will cross its line
      const cross = from + (aim - from) * ((0.5 - FW.GAP - FW.BALL) / 0.5);
      FW.slide(s, w, (cross - FW.PAD) / (1 - FW.PAD * 2));
      if (w < 2) launch(s, 0.5, from, vn, va); else launch(s, from, 0.5, va, vn);
      const e = untilEvent(s, rnd);
      assert.ok(e && e.hit && e.lost < 0, `wall ${w}, try ${k}`);
    }
  }
  // four players whose paddles are always right: the ball stays on the table, and keeps a share of its speed each way
  const s = FW.newRound(4);
  let hits = 0;
  for (let k = 0; k < 60 * 120; k++) {
    for (let w = 0; w < 4; w++) FW.slide(s, w, ((w < 2 ? s.ball.y : s.ball.x) - FW.PAD) / (1 - FW.PAD * 2) + (rnd() - 0.5) * 0.2);
    const e = FW.step(s, DT, rnd), b = s.ball;
    hits += e.hit;
    assert.equal(e.lost, -1, `step ${k}`);
    assert.ok(b.x > 0 && b.x < 1 && b.y > 0 && b.y < 1, `step ${k}: on the table`);
    if (s.wait > 0) continue;
    assert.ok(s.speed <= FW.MAX_SPEED + 1e-9 && Math.abs(Math.hypot(b.vx, b.vy) - s.speed) < 1e-9);
    assert.ok(Math.min(Math.abs(b.vx), Math.abs(b.vy)) >= s.speed * FW.MIN_SHARE - 1e-9, `step ${k}: not along a wall`);
  }
  assert.ok(hits > 100 && s.speed === FW.MAX_SPEED, 'a long rally reaches the top speed');
  // two players, solid walls above and below, the ball as fast as it gets and as steep as it gets
  const t = FW.newRound(2);
  launch(t, 0.5, 0.5, FW.MAX_SPEED * FW.MIN_SHARE, -FW.MAX_SPEED * Math.sqrt(1 - FW.MIN_SHARE ** 2));
  for (let k = 0; k < 600 && t.wait <= 0; k++) {
    FW.slide(t, 0, 0); FW.slide(t, 1, 0);
    FW.step(t, 1 / 20, rnd); // even at a very slow frame
    assert.ok(t.ball.y >= FW.BALL - 1e-9 && t.ball.y <= 1 - FW.BALL + 1e-9, 'a solid wall holds');
  }
});

test('four walls: a player with no lives is out, their wall turns solid, and the round is ranked by who lasted', () => {
  const rnd = seeded(3), s = FW.newRound(3, 1); // left, right and bottom; one life each
  FW.slide(s, 2, 0);
  launch(s, 0.8, 0.5, 0.1, 0.6); // at the bottom wall, far from its paddle
  let e = untilEvent(s, rnd);
  assert.equal(e.lost, 2);
  assert.deepEqual(s.lives, [1, 1, 0]);
  assert.ok(s.outAt[2] > 0);
  assert.equal(FW.over(s, 90), false, 'two are still in');
  launch(s, 0.8, 0.5, 0.1, 0.6); // the same shot again
  e = untilEvent(s, rnd);
  assert.ok(e.wall && e.lost < 0 && s.ball.vy < 0, 'the wall of a player who is out is solid');
  FW.slide(s, 0, 1);
  launch(s, 0.4, 0.2, -0.6, 0.1);
  e = untilEvent(s, rnd);
  assert.equal(e.lost, 0);
  assert.equal(FW.over(s, 90), true, 'one player is left');
  assert.deepEqual(FW.order(s), [[1], [0], [2]], 'the last one in, then the others, the last one out first');

  // time is up: the players still in share it, most lives first
  const t = FW.newRound(4);
  assert.equal(FW.over(t, 90), false);
  t.t = 90;
  assert.equal(FW.over(t, 90), true);
  assert.deepEqual(FW.order(t), [[0, 1, 2, 3]]);
  Object.assign(t, { lives: [2, 0, 3, 2], outAt: [0, 40, 0, 0] });
  assert.deepEqual(FW.order(t), [[2], [0, 3], [1]]);
  Object.assign(t, { lives: [2, 0, 2, 0], outAt: [0, 30, 0, 50] });
  assert.deepEqual(FW.order(t), [[0, 2], [3], [1]]);
});

test('four walls: what a phone sends is checked', () => {
  const s = FW.newRound(2);
  for (const bad of ['0.5', null, undefined, NaN, Infinity, [0.5], {}]) assert.equal(FW.slide(s, 0, bad), false, String(bad));
  for (const who of [2, 5, -1, 'a', undefined]) assert.equal(FW.slide(s, who, 0.5), false, String(who)); // a wall with no player has no paddle
  assert.deepEqual(s.pads, [0.5, 0.5], 'nothing moved');
  assert.equal(FW.slide(s, 0, 7), true);
  assert.equal(FW.slide(s, 1, -3), true);
  assert.ok(Math.abs(s.pads[0] - (1 - FW.PAD)) < 1e-12 && Math.abs(s.pads[1] - FW.PAD) < 1e-12, 'a paddle stays on its wall');
  FW.slide(s, 0, 0.5);
  assert.ok(Math.abs(s.pads[0] - 0.5) < 1e-12, 'the paddle is where the finger is, at once');
});

test('four walls: whole games of random play end with everyone ranked', () => {
  for (const [n, lives, rounds] of [[2, 3, 3], [3, 3, 3], [4, 3, 3], [4, 1, 1]]) {
    wholeGame(n, rounds, (seed) => {
      const rnd = seeded(seed * 7 + n), s = FW.newRound(n, lives);
      for (let k = 0; !FW.over(s, 90); k++) {
        if (k % 9 === 0) for (let w = 0; w < n; w++) FW.slide(s, w, rnd());
        const e = FW.step(s, DT, rnd), b = s.ball;
        assert.ok(b.x > -0.1 && b.x < 1.1 && b.y > -0.1 && b.y < 1.1 && s.lives.every((left) => left >= 0), `step ${k}`);
        if (e.lost >= 0) assert.ok(e.lost < n, 'only a guarded wall lets the ball through');
      }
      const order = FW.order(s), up = s.lives.flatMap((left, w) => (left > 0 ? [w] : []));
      assert.ok(s.t <= 90 + DT);
      if (s.t < 90) assert.deepEqual(order[0], up, 'the last player in takes the round');
      else assert.ok(up.length > 1 && order[0].every((w) => s.lives[w] === Math.max(...s.lives)), 'time is up: most lives first');
      return order;
    });
  }
});

// ---------- Rock Fall ----------

test('rock fall: rocks start outside the field with a warning, get more and bigger, and come from the sides only later', () => {
  const rnd = seeded(5), s = RF.newRound(3), born = [0, 0, 0], size = [0, 0, 0];
  let sidesEarly = 0, sidesLate = 0, firstIn = 0;
  for (let k = 0; k < 60 * 60; k++) {
    const old = new Set(s.rocks);
    RF.step(s, DT, rnd);
    for (const rock of s.rocks) {
      if (!firstIn && !RF.waiting(rock)) firstIn = s.t;
      if (old.has(rock)) continue;
      assert.ok(RF.waiting(rock), 'a new rock is wholly outside the field, so never on top of a piece');
      const gap = rock.vy ? -(rock.y + rock.r) : rock.vx > 0 ? -(rock.x + rock.r) : rock.x - rock.r - RF.W;
      assert.ok(Math.abs(gap / Math.hypot(rock.vx, rock.vy) - RF.WARN) < 1e-9, 'its mark shows for half a second before it comes in');
      assert.ok((rock.vx === 0) !== (rock.vy === 0) && rock.vy >= 0, 'straight down, or straight in from a side');
      if (rock.vx) { if (s.t <= RF.SIDES_FROM) sidesEarly++; else sidesLate++; }
      born[Math.min(2, Math.floor(s.t / 20))]++;
      size[Math.min(2, Math.floor(s.t / 20))] += rock.r;
    }
    assert.ok(s.rocks.length < 80 && s.rocks.every((rock) => rock.y - rock.r <= RF.H), 'rocks that have left the field are gone');
  }
  assert.ok(firstIn > 1, 'nothing reaches the field in the first second');
  assert.equal(sidesEarly, 0);
  assert.ok(sidesLate > 20);
  assert.ok(born[0] < born[1] && born[1] < born[2], `more and more: ${born}`);
  assert.ok(size[0] / born[0] < size[1] / born[1] && size[1] / born[1] < size[2] / born[2], 'and bigger');
  assert.ok(RF.rate(0) <= 1 && RF.rate(40) > 10);
});

test('rock fall: the stick sets the speed at once, a piece stops when the stick is let go, and it stays in the field', () => {
  const s = RF.newRound(1), p = s.pieces[0];
  s.due = -1e9; // no rocks in this test
  let x = p.x;
  RF.steer(s, 0, 1, 0);
  RF.step(s, DT);
  assert.ok(Math.abs(p.x - x - RF.SPEED * DT) < 1e-12, 'full tilt is top speed in the very next step');
  x = p.x;
  RF.steer(s, 0, -0.5, 0);
  RF.step(s, DT);
  assert.ok(Math.abs(p.x - x + RF.SPEED * DT / 2) < 1e-12, 'half tilt is half speed, the other way, with no slide');
  x = p.x;
  RF.steer(s, 0, 0, 0);
  RF.step(s, DT);
  assert.equal(p.x, x, 'let go: it stands still');
  RF.steer(s, 0, 3, 4);
  assert.ok(Math.abs(p.sx - 0.6) < 1e-12 && Math.abs(p.sy - 0.8) < 1e-12, 'a stick cannot be pushed past full tilt');
  for (let k = 0; k < 600; k++) RF.step(s, DT);
  assert.deepEqual([p.x, p.y], [RF.W - RF.BODY, RF.H - RF.BODY], 'the bottom right corner holds it');
  RF.steer(s, 0, -1, -1);
  for (let k = 0; k < 600; k++) RF.step(s, DT);
  assert.deepEqual([p.x, p.y], [RF.BODY, RF.BODY], 'and so does the top left');
  assert.equal(p.alive, true);
});

test('rock fall: a touch puts a piece out, pieces do not push each other, and pieces hit in the same step share', () => {
  const s = RF.newRound(4);
  s.due = -1e9;
  const rock = { x: 5, y: 2, vx: 0, vy: 3, r: 0.6, shape: 0, spin: 0 };
  [[5, 5], [5, 5], [5 + RF.BODY + 0.6 + 0.02, 5], [12, 5]].forEach(([x, y], who) => Object.assign(s.pieces[who], { x, y }));
  s.rocks.push(rock);
  let died = [];
  for (let k = 0; k < 200 && !died.length; k++) died = RF.step(s, DT).died;
  assert.deepEqual(died, [0, 1], 'two pieces on the same spot go out together');
  assert.deepEqual([s.pieces[0].x, s.pieces[1].x], [5, 5], 'and neither pushed the other away');
  assert.ok(rock.y < 5 - 0.6, 'the rock had only just reached them');
  assert.equal(RF.over(s, 60), false);
  for (let k = 0; k < 200; k++) assert.deepEqual(RF.step(s, DT).died, []);
  assert.ok(s.pieces[2].alive && s.rocks.length === 0, 'a rock that passes just beside a piece does not count, and it is gone at the bottom');
  s.rocks.push({ x: 12, y: 4, vx: 0, vy: 3, r: 0.6, shape: 0, spin: 0 });
  for (let k = 0; k < 60; k++) RF.step(s, DT);
  assert.equal(s.pieces[3].alive, false);
  assert.equal(RF.over(s, 60), true, 'one piece is left');
  assert.deepEqual(RF.order(s), [[2], [3], [0, 1]], 'the last one in, then the others, the last one out first');
  const t = RF.newRound(3);
  assert.equal(RF.over(t, 60), false);
  t.t = 60;
  assert.equal(RF.over(t, 60), true);
  assert.deepEqual(RF.order(t), [[0, 1, 2]], 'time is up: the pieces still in share the round');
});

test('rock fall: what a phone sends is checked', () => {
  const s = RF.newRound(2);
  RF.steer(s, 0, 0.3, -0.4);
  for (const [x, y] of [['1', 0], [0, null], [NaN, 0], [0, Infinity], [undefined, undefined], [[1], 0]]) assert.equal(RF.steer(s, 0, x, y), false, `${x}, ${y}`);
  for (const who of [2, -1, 'a', undefined]) assert.equal(RF.steer(s, who, 1, 0), false, String(who));
  assert.deepEqual([s.pieces[0].sx, s.pieces[0].sy, s.pieces[1].sx, s.pieces[1].sy], [0.3, -0.4, 0, 0], 'nothing changed');
});

test('rock fall: whole games of random play end before the minute is up, and a quick game starts in heavy rain', () => {
  for (const [n, from, limit, rounds] of [[2, 0, 60, 3], [5, 0, 60, 3], [10, 0, 60, 3], [4, 40, 50, 1], [10, 40, 50, 1]]) {
    wholeGame(n, rounds, (seed) => {
      const rnd = seeded(seed * 11 + n), s = RF.newRound(n, from);
      assert.equal(new Set(s.pieces.map((p) => p.x)).size, n, 'every piece starts on its own spot');
      let outs = 0;
      for (let k = 0; !RF.over(s, limit); k++) {
        if (k % 9 === 0) for (let who = 0; who < n; who++) RF.steer(s, who, rnd() * 2 - 1, rnd() * 2 - 1);
        outs += RF.step(s, DT, rnd).died.length;
        assert.ok(s.pieces.every((p) => p.x >= RF.BODY && p.x <= RF.W - RF.BODY && p.y >= RF.BODY && p.y <= RF.H - RF.BODY), `step ${k}`);
      }
      const order = RF.order(s), up = s.pieces.flatMap((p, who) => (p.alive ? [who] : []));
      assert.ok(s.t < limit, `the rain wins before the time is up (${n} players from ${from}: ${s.t.toFixed(1)} s)`);
      assert.ok(up.length < 2 && outs === n - up.length);
      if (up.length) assert.deepEqual(order[0], up, 'the last piece in takes the round');
      if (from) assert.ok(s.t - from < 10 && s.t - from > RF.WARN, 'a quick round is short, but not over before a rock has come in');
      return order;
    });
  }
});

// ---------- Tug of War ----------

// Sides as the lobby gives them when nobody picks: cream, red, cream, red in seat order.
const seats = (n) => Array.from({ length: n }, (_, who) => who % 2);
// Everyone in `who` taps hands in turn every `every` steps; returns the side that won, or -1 after `seconds`.
function pullFor(s, seconds, who, every = 10, away) {
  for (let k = 0; k < seconds * 60; k++) {
    if (k % every === 0) for (const w of who) TW.tap(s, w, (k / every) % 2, s.t * 1000);
    const side = TW.step(s, DT, away);
    if (side >= 0) return side;
  }
  return -1;
}

test('tug of war: hands in turn pull, the same hand twice slips, and taps no human could make add nothing', () => {
  const s = TW.newRound(seats(2)), p = s.hands[0];
  assert.equal(TW.tap(s, 0, 0, 1000), 'pull');
  assert.equal(TW.tap(s, 0, 1, 1100), 'pull');
  assert.equal(p.pull, TW.KICK * 2);
  assert.equal(TW.tap(s, 0, 1, 1200), 'slip');
  assert.equal(p.pull, TW.KICK * 2 * TW.SLIP, 'a slip adds nothing and the pull drops');
  assert.equal(TW.tap(s, 0, 0, 1200 + TW.MIN_GAP_MS - 1), 'soon');
  assert.equal(p.pull, TW.KICK * 2 * TW.SLIP, 'too soon after the last tap: nothing');
  assert.equal(TW.tap(s, 0, 1, 1300), 'pull', 'the tap that came too soon was still the other hand, so this one is no slip');
  assert.equal(s.hands[1].pull, 0, 'the other player is not touched');
  const before = p.pull;
  for (let k = 0; k < 60; k++) TW.step(s, DT);
  assert.ok(p.pull < before * 0.3 && p.pull > before * 0.2, 'a pull fades in about a second without taps');

  // two buttons hammered every 5 ms: one tap in every MIN_GAP_MS counts, no more
  const t = TW.newRound(seats(2));
  let good = 0;
  for (let ms = 0; ms < 1000; ms += 5) if (TW.tap(t, 0, (ms / 5) % 2, ms) === 'pull') good++;
  assert.ok(good > 0 && good <= Math.ceil(1000 / TW.MIN_GAP_MS), String(good));
  // one button hammered: slips, and next to no pull
  const u = TW.newRound(seats(2));
  for (let ms = 0; ms < 1000; ms += 60) TW.tap(u, 0, 0, ms);
  assert.ok(u.hands[0].pull < TW.KICK * 0.01);
});

test('tug of war: the flag goes to the side that pulls harder, with some weight, and over the line takes the round', () => {
  const s = TW.newRound(seats(2));
  TW.tap(s, 1, 0, 0);
  TW.step(s, DT);
  const first = s.v;
  assert.ok(first > 0 && s.x > 0 && s.x < 0.001, 'toward the side that pulls, and no jump');
  assert.equal(pullFor(s, 0.5, [1]), -1);
  assert.ok(s.v > first * 3, 'the rope picks up speed bit by bit');
  assert.equal(pullFor(s, 40, [1]), 1);
  assert.equal(s.x, s.line);
  assert.ok(s.t > 1.5 && s.t < 10, `one side alone wins in a few seconds, not in a blink (${s.t.toFixed(1)} s)`);
  assert.deepEqual(TW.order(s), [[1], [0]]);

  // the lines of a quick game are half as far away
  const far = TW.newRound(seats(2)), near = TW.newRound(seats(2), 0.5);
  assert.equal(pullFor(far, 40, [0]), 0);
  assert.equal(pullFor(near, 40, [0]), 0);
  assert.ok(near.x === -0.5 && far.x === -1 && near.t < far.t);

  // both sides pull the same: the flag stays where it is, and at the end of the time both share
  const level = TW.newRound(seats(2));
  assert.equal(pullFor(level, 40, [0, 1]), -1);
  assert.equal(level.x, 0);
  assert.deepEqual(TW.order(level), [[0, 1]]);
  // otherwise the side the flag is on takes it
  const t = TW.newRound(seats(5));
  t.x = -0.2;
  assert.deepEqual(TW.order(t), [[0, 2, 4], [1, 3]]);
  t.x = 0.01;
  assert.deepEqual(TW.order(t), [[1, 3], [0, 2, 4]]);
});

test('tug of war: a bigger team is no stronger, a player who is away does not count, and an empty side pulls nothing', () => {
  const s = TW.newRound(seats(3)); // left: players 0 and 2; right: player 1
  assert.equal(pullFor(s, 10, [0, 1, 2]), -1);
  assert.equal(s.x, 0, 'two against one, all pulling the same: level');
  assert.equal(TW.teamPull(s, 0), TW.teamPull(s, 1));

  const idle = TW.newRound(seats(3)); // player 2 is there but does not pull: the left side is only half as strong
  pullFor(idle, 1, [0, 1]);
  assert.equal(TW.teamPull(idle, 0), TW.teamPull(idle, 1) / 2);
  assert.equal(pullFor(idle, 40, [0, 1]), 1);

  const away = (who) => who === 2, gone = TW.newRound(seats(3)); // player 2's phone has dropped out: the left side is not punished for it
  assert.equal(pullFor(gone, 10, [0, 1], 10, away), -1);
  assert.equal(gone.x, 0);
  assert.equal(TW.teamPull(gone, 0, away), TW.teamPull(gone, 1, away));

  const alone = TW.newRound(seats(2)), nobody = (who) => who === 1; // the whole right side is away, and its pull with it
  pullFor(alone, 0.5, [0, 1]);
  assert.ok(alone.hands[1].pull > 0);
  assert.equal(TW.teamPull(alone, 1, nobody), 0);
  assert.equal(pullFor(alone, 40, [0, 1], 10, nobody), 0);
});

test('tug of war: what a phone sends is checked', () => {
  const s = TW.newRound(seats(2));
  for (const hand of [2, -1, '0', null, undefined, 0.5, true]) assert.equal(TW.tap(s, 0, hand, 1000), false, String(hand));
  for (const who of [2, -1, 'a', undefined]) assert.equal(TW.tap(s, who, 0, 1000), false, String(who));
  for (const now of [NaN, undefined, '5', Infinity]) assert.equal(TW.tap(s, 0, 0, now), false, String(now));
  assert.deepEqual(s.hands.map((p) => [p.pull, p.last]), [[0, -1], [0, -1]], 'nothing changed');
});

test('tug of war: whole games of random tapping end, every round with a side in front or at the end of its time', () => {
  for (const [n, line, limit, rounds] of [[2, 1, 40, 3], [3, 1, 40, 3], [7, 1, 40, 3], [16, 1, 40, 3], [16, 0.5, 10, 1], [2, 0.5, 10, 1]]) {
    wholeGame(n, rounds, (seed) => {
      const rnd = seeded(seed * 13 + n), s = TW.newRound(seats(n), line), keen = Array.from({ length: n }, () => 0.05 + rnd() * 0.15);
      let side = -1;
      while (side < 0 && s.t < limit) {
        for (let who = 0; who < n; who++) {
          const last = s.hands[who].last; // mostly the other hand, now and then the same one, at any moment
          if (rnd() < keen[who]) assert.ok(TW.tap(s, who, last < 0 || rnd() < 0.15 ? Math.floor(rnd() * 2) : 1 - last, s.t * 1000));
        }
        side = TW.step(s, DT, (who) => n > 4 && who === 4);
        assert.ok(Math.abs(s.x) <= line && s.hands.every((p) => p.pull >= 0));
      }
      const order = TW.order(s);
      assert.ok(s.t <= limit + DT && s.x !== 0 && s.hands.every((p) => p.last >= 0), 'everyone tapped, and the flag moved');
      if (side >= 0) assert.equal(Math.abs(s.x), line);
      if (s.x === 0) assert.equal(order.length, 1);
      else {
        assert.equal(order.length, 2);
        assert.ok(order[0].every((who) => s.sides[who] === (s.x < 0 ? 0 : 1)) && order[1].every((who) => s.sides[who] === (s.x < 0 ? 1 : 0)), 'the side the flag is on, then the other');
        assert.ok(Math.abs(order[0].length - order[1].length) <= 1, 'the teams are as even as they go');
      }
      return order;
    });
  }
});
