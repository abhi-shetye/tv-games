// The rules of batch A of version 9, the ball games on a pitch: Kick About, Big Ball and Try Line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { steer, gap } from '../kit/field.js';
import * as KA from '../games/kick-about/rules.js';
import * as BB from '../games/big-ball/rules.js';
import * as TL from '../games/try-line/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const run = (G, s, seconds, ...more) => { let last; for (let k = 0; k < Math.round(seconds / DT); k++) last = G.step(s, DT, ...more); return last; };
// Step until the report has this key set (a goal, a try); returns that report, or null when it never came.
function until(G, s, key, seconds = 10) {
  for (let k = 0; k < seconds / DT; k++) { const e = G.step(s, DT); if (e[key] >= 0) return e; }
  return null;
}
const ownHalf = (s) => s.players.every((p) => (p.side ? p.x > KA.W / 2 : p.x < KA.W / 2)); // the three games share the pitch

// A whole match as random phones play it: sticks that jump about and buttons pressed at any time. It must end by
// itself within `limit` seconds, with every player in the final order once.
function randomMatch(G, s, rnd, limit) {
  const n = s.players.length;
  for (let k = 0; ; k++) {
    assert.ok(k * DT <= limit, 'the match ends by itself');
    if (k % 12 === 0) s.players.forEach((p) => { if (rnd() < 0.8) steer(p, rnd() * 2 - 1, rnd() * 2 - 1); });
    if (G.press) for (let who = 0; who < n; who++) if (rnd() < 0.03) G.press(s, who);
    if (G.step(s, DT).done) break;
  }
  everyone(G.order(s), n);
  for (const p of s.players) assert.ok(p.x >= 0 && p.x <= G.W && p.y >= 0 && p.y <= G.H, 'everyone is still on the pitch');
  return s;
}

// ---------- Kick About ----------

test('kick about: the teams line up in their own halves, and the smaller team is a little quicker', () => {
  for (const sides of [[0, 1], [0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 1, 1, 1, 1, 1, 1], [0, 0, 0, 1]]) {
    const s = KA.newMatch(sides);
    assert.ok(ownHalf(s));
    s.players.forEach((p, i) => s.players.forEach((q, j) => assert.ok(i >= j || gap(p, q) > 0, 'nobody stands on another player')));
    assert.ok(s.players.every((p) => p.r >= 0.4 && p.y > p.r && p.y < KA.H - p.r));
  }
  const s = KA.newMatch([0, 0, 0, 1]);
  assert.deepEqual(s.players.map((p) => p.edge), [1, 1, 1, 1.2]);
  steer(s.players[0], 0, 1); steer(s.players[3], 0, 1);
  const y = [s.players[0].y, s.players[3].y];
  run(KA, s, 0.5);
  assert.ok(s.players[3].y - y[1] > (s.players[0].y - y[0]) * 1.15);
});

test('kick about: the stick and the button refuse what is not theirs; the button dashes away from the ball and kicks next to it', () => {
  const s = KA.newMatch([0, 1]), [a] = s.players;
  assert.equal(steer(s.players[5], 1, 0), false);
  assert.equal(steer(a, NaN, 0), false);
  assert.equal(steer(a, '1', 0), false);
  assert.ok(steer(a, 3, 4) && Math.abs(Math.hypot(a.sx, a.sy) - 1) < 1e-9, 'a push past full tilt is full tilt');
  steer(a, 0, 0);
  for (const who of [-1, 2, 0.5, 'x', null, undefined]) assert.equal(KA.press(s, who), false);

  const x = a.x;
  assert.equal(KA.press(s, 0), 'dash'); // the ball is far away
  assert.equal(KA.press(s, 0), false, 'the next dash has to wait');
  run(KA, s, KA.DASH_TIME);
  assert.ok(a.x - x > KA.SPEED * KA.DASH_TIME * 2, 'a dash is much faster than a walk, the way the player faces');
  run(KA, s, KA.DASH_WAIT);
  assert.equal(KA.press(s, 0), 'dash');

  Object.assign(a, { x: s.ball.x - a.r - KA.BALL - 0.2, y: s.ball.y, a: -Math.PI / 2, dash: 0 }); // beside the ball, facing up the pitch
  assert.equal(KA.press(s, 0), 'kick');
  assert.ok(Math.abs(s.ball.vx) < 1e-9 && s.ball.vy < -9, 'the ball goes the way the player faces, hard');
  assert.equal(s.ball.by, 0);

  s.pause = 1;
  assert.equal(KA.press(s, 1), false, 'no kick and no dash in the rest after a goal');
  s.pause = 0; s.t = s.time + s.extra;
  assert.equal(KA.press(s, 1), false, 'and none after the match');
});

test('kick about: a kick into the goal scores, the scorer gets it, and everyone goes back to their own half for a rest', () => {
  const s = KA.newMatch([0, 1, 0, 1]), [a, b] = s.players;
  Object.assign(a, { x: KA.W - 3, y: KA.H / 2, a: 0 });
  Object.assign(s.ball, { x: a.x + a.r + KA.BALL + 0.1, y: a.y });
  assert.equal(KA.press(s, 0), 'kick');
  let e = until(KA, s, 'goal');
  assert.deepEqual([e.goal, e.scorer, e.done], [0, 0, false]);
  assert.deepEqual([s.score, s.goals], [[1, 0], [1, 0, 0, 0]]);
  assert.deepEqual([s.ball.x, s.ball.y, s.ball.vx, s.ball.vy], [KA.W / 2, KA.H / 2, 0, 0]);
  assert.ok(ownHalf(s) && s.pause === KA.PAUSE);

  steer(a, 1, 0);
  const x = a.x;
  run(KA, s, KA.PAUSE - 0.1);
  assert.equal(a.x, x, 'nobody moves in the rest after a goal');
  run(KA, s, 0.5);
  assert.ok(a.x > x, 'then the game goes on, and a stick that was held all the time still counts');
  steer(a, 0, 0);

  Object.assign(b, { x: KA.W - 3, y: KA.H / 2, a: 0 }); // a Red player kicks into the Red goal
  Object.assign(s.ball, { x: b.x + b.r + KA.BALL + 0.1, y: b.y, vx: 0, vy: 0 });
  KA.press(s, 1);
  e = until(KA, s, 'goal');
  assert.deepEqual([e.goal, e.scorer], [0, -1], 'an own goal counts for the other team and for no player');
  assert.deepEqual([s.score, s.goals], [[2, 0], [1, 0, 0, 0]]);

  s.pause = 0;
  Object.assign(b, { x: 3, y: 1.2, a: Math.PI }); // at the end wall beside the goal: the ball comes back
  Object.assign(s.ball, { x: b.x - b.r - KA.BALL - 0.1, y: b.y });
  KA.press(s, 1);
  for (let k = 0; k < 60 && !e.wall; k++) { e = KA.step(s, DT); assert.equal(e.goal, -1); }
  assert.ok(e.wall && s.ball.vx > 0 && s.ball.x >= KA.BALL, 'the wall beside the goal sends the ball back');
});

test('kick about: a player who runs into the ball pushes it along', () => {
  const s = KA.newMatch([0, 1]), [a, b] = s.players;
  Object.assign(a, { x: 6, y: KA.H / 2 });
  b.y = 1; // out of the way
  steer(a, 1, 0);
  run(KA, s, 1.2);
  assert.ok(s.ball.x > KA.W / 2 + 1.5 && s.ball.x > a.x && s.ball.by === 0);
  assert.ok(gap(a, s.ball) < 1, 'and it stays near their feet');

  const t = KA.newMatch([0, 1]), [c, d] = t.players; // two who meet at the ball head on: neither seat wins it
  Object.assign(c, { x: 6, y: KA.H / 2 }); Object.assign(d, { x: 10, y: KA.H / 2 });
  steer(c, 1, 0); steer(d, -1, 0);
  run(KA, t, 1.5);
  assert.ok(Math.abs(t.ball.x - KA.W / 2) < 0.2 && Math.abs(c.x + d.x - KA.W) < 1e-6, 'the ball is held between them');
});

test('kick about: level at full time is a golden goal, and after that a draw', () => {
  let s = KA.newMatch([0, 1], 1, 2);
  assert.equal(run(KA, s, 1.5).done, false, 'level: the match goes on');
  Object.assign(s.ball, { x: -0.01, y: KA.H / 2 + 1 }); // over the left goal line: a goal for Red
  const e = KA.step(s, DT);
  assert.deepEqual([e.goal, e.done], [1, true]);
  assert.deepEqual(KA.order(s), [[1], [0]]);

  s = KA.newMatch([0, 1, 0], 1, 2);
  assert.equal(run(KA, s, 2.9).done, false);
  assert.equal(run(KA, s, 0.2).done, true);
  assert.deepEqual(KA.order(s), [[0, 1, 2]], 'a draw: everyone shares');

  s = KA.newMatch([0, 1, 0], 1, 0); // no golden goal (the quick game)
  s.score = [2, 1];
  assert.equal(run(KA, s, 0.9).done, false);
  assert.equal(run(KA, s, 0.2).done, true);
  assert.deepEqual(KA.order(s), [[0, 2], [1]]);
});

test('kick about: whole matches with random phones end by themselves, for 2, for 8 and for uneven teams', () => {
  [[0, 1], [0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 0], [0, 0, 1]].forEach((sides, k) => {
    const s = randomMatch(KA, KA.newMatch(sides), seeded(k + 1), KA.TIME + KA.EXTRA + 0.1);
    assert.ok(s.goals.reduce((a, b) => a + b) <= s.score[0] + s.score[1]);
    randomMatch(KA, KA.newMatch(sides, 8, 0), seeded(k + 11), 8.1); // the quick game: 8 seconds whatever happens
  });
});

// ---------- Big Ball ----------

// k Cream players stand against the left of the ball and push at its middle for 2 seconds: the ball's speed then.
// The Red players (as many) stand out of the way, or, with `both`, push back from the right in the same way.
function shove(k, both = false) {
  const s = BB.newMatch(Array.from({ length: k * 2 }, (_, who) => (who < k ? 0 : 1)));
  s.players.forEach((p, who) => {
    const i = who % k, turn = (i - (k - 1) / 2) * 0.75, far = BB.BALL + p.r, way = p.side ? 1 : -1;
    Object.assign(p, p.side && !both ? { x: BB.W - 1, y: 0.6 + i } : { x: s.ball.x + way * Math.cos(turn) * far, y: s.ball.y + Math.sin(turn) * far });
  });
  for (let n = 0; n < 120; n++) {
    s.players.forEach((p) => { if (!p.side || both) steer(p, s.ball.x - p.x, s.ball.y - p.y); }); // always at the middle of the ball
    BB.step(s, DT);
  }
  return s;
}

test('big ball: one player moves it at a crawl, two move it well, more are faster, and equal pushes hold it still', () => {
  const [one, two, three] = [1, 2, 3].map((k) => shove(k).ball.vx);
  assert.ok(one > 0.4 && one < 1, `a crawl (${one})`);
  assert.ok(two > one * 2 && three > two && three < KA.SPEED, `more hands, more speed (${two}, ${three})`);
  const s = shove(1);
  assert.ok(s.pushed[0] > 1.9 && s.pushed[1] === 0, 'the seconds each player pushed are counted');
  assert.ok(gap(s.players[0], s.ball) > -1e-9, 'nobody walks into the ball');
  const held = shove(3, true);
  assert.ok(Math.abs(held.ball.x - BB.W / 2) < 0.05 && Math.abs(held.ball.vx) < 0.05, 'three against three: it stays');

  const t = BB.newMatch([0, 1, 0, 1]), [a, b] = t.players; // players do not pass through each other
  Object.assign(a, { x: 3, y: 1 }); Object.assign(b, { x: 5, y: 1 });
  steer(a, 1, 0); steer(b, -1, 0);
  run(BB, t, 1);
  assert.ok(gap(a, b) > -1e-9 && a.x < b.x);
  assert.equal(steer(t.players[4], 1, 0), false, 'the stick of a player who is not there');
  assert.equal(steer(a, 0, Infinity), false);
});

test('big ball: a team with fewer players pushes as hard as the bigger team, and walks no faster', () => {
  const s = BB.newMatch([0, 0, 0, 1]), lone = s.players[3];
  assert.ok(s.weight[0] === 1 && s.weight[1] > 2.4 && s.weight[1] < 3, 'one counts for nearly three: three side by side push partly across the ball');
  assert.ok(s.players.every((p) => p.edge === 1));
  Object.assign(lone, { x: s.ball.x + BB.BALL + lone.r, y: s.ball.y });
  steer(lone, -1, 0);
  run(BB, s, 2);
  assert.ok(s.ball.vx < -shove(2).ball.vx, 'one player against three moves the ball better than two of an even match');
  for (const n of [4, 8, 16]) for (let k = 1; k < n; k++) { // any split: the bigger team counts 1, the smaller team more, and never less with fewer players
    const w = BB.newMatch(Array.from({ length: n }, (_, who) => (who < k ? 0 : 1))).weight, small = k < n - k ? 0 : 1;
    assert.ok(w[1 - small] === 1 && w[small] >= 1 && w[small] < 4.5, `${k} against ${n - k}: ${w}`);
  }
  assert.ok(BB.crowd(1, 0.4) === 1 && BB.crowd(2, 0.4) > 1.8 && BB.crowd(4, 0.4) > BB.crowd(3, 0.4) && BB.crowd(15, 0.4) < 4.2, 'about four players are all that fit behind the ball');
  s.ball.x = BB.LINE - BB.BALL - 0.01; // over the Cream line: a point, and everyone starts again
  BB.step(s, DT);
  assert.ok(s.players.every((p) => p.edge === 1), 'still no quicker after the restart');
});

test('big ball: the ball wholly over the other end line is a point, then it is back in the middle; two points win', () => {
  const s = BB.newMatch([0, 1, 0, 1]);
  s.ball.x = BB.W - BB.LINE + BB.BALL - 0.01; // a sliver of it is still on the line
  assert.equal(BB.step(s, DT).point, -1);
  s.ball.x = BB.W - BB.LINE + BB.BALL + 0.01;
  let e = BB.step(s, DT);
  assert.deepEqual([e.point, e.done, s.score], [0, false, [1, 0]]);
  assert.deepEqual([s.ball.x, s.ball.y, s.pause], [BB.W / 2, BB.H / 2, BB.PAUSE]);
  assert.ok(ownHalf(s));
  steer(s.players[0], 1, 0);
  const x = s.players[0].x;
  run(BB, s, BB.PAUSE - 0.1);
  assert.equal(s.players[0].x, x, 'nobody moves in the rest after a point');
  run(BB, s, 0.2);
  s.ball.x = BB.LINE - BB.BALL - 0.01;
  e = BB.step(s, DT);
  assert.deepEqual([e.point, e.done, s.score], [1, false, [1, 1]]);
  run(BB, s, BB.PAUSE + 0.1);
  s.ball.x = BB.LINE - BB.BALL - 0.01;
  e = BB.step(s, DT);
  assert.deepEqual([e.point, e.done, s.score], [1, true, [1, 2]]);
  assert.deepEqual(BB.order(s), [[1, 3], [0, 2]]);
});

test('big ball: when the time is up the points decide, and level on points the place of the ball does', () => {
  const s = BB.newMatch([0, 1, 0, 1], 1);
  assert.equal(run(BB, s, 0.9).done, false);
  assert.equal(run(BB, s, 0.2).done, true);
  assert.deepEqual(BB.order(s), [[0, 1, 2, 3]], 'the ball dead in the middle: shared');
  s.ball.x = BB.W / 2 + BB.MID - 0.01;
  assert.deepEqual(BB.order(s), [[0, 1, 2, 3]], 'and a hair off the middle is still the middle');
  s.ball.x = BB.W / 2 + 0.5;
  assert.deepEqual(BB.order(s), [[0, 2], [1, 3]], 'the ball is in the Red half: Cream has pushed it further');
  s.ball.x = BB.W / 2 - 0.5;
  assert.deepEqual(BB.order(s), [[1, 3], [0, 2]]);
  s.score = [1, 0];
  assert.deepEqual(BB.order(s), [[0, 2], [1, 3]], 'a point counts for more than the place of the ball');
});

test('big ball: whole matches with random phones end by themselves, for 4, for 16 and for uneven teams', () => {
  const even = (n) => Array.from({ length: n }, (_, who) => who % 2);
  [even(4), even(16), [0, 0, 0, 1], [1, ...Array(15).fill(0)], [0, 0, 1, 1, 1, 1, 1], [0, 1]].forEach((sides, k) => {
    randomMatch(BB, BB.newMatch(sides), seeded(k + 21), BB.TIME + 0.1);
    randomMatch(BB, BB.newMatch(sides, 8, 1), seeded(k + 31), 8.1); // the quick game: 8 seconds whatever happens
  });
  // and one that is played to win: everyone walks at the ball, the Cream team is one more
  const s = BB.newMatch([0, 1, 0, 1, 0]);
  let e;
  for (let k = 0; k < BB.TIME / DT + 9 && !e?.done; k++) {
    s.players.forEach((p) => steer(p, s.ball.x - (p.side ? 1 : -1) * BB.BALL - p.x, s.ball.y - p.y)); // to their own side of the ball
    e = BB.step(s, DT);
  }
  assert.ok(e.done);
  everyone(BB.order(s), 5);
});

// ---------- Try Line ----------

const cream = () => 0, red = () => 0.9; // the lot: which team starts with the ball

test('try line: the teams line up in front of their zones and the lot gives one player the ball', () => {
  for (const sides of [[0, 1], [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [0, 0, 0, 1]]) {
    const s = TL.newMatch(sides, TL.TIME, cream);
    assert.ok(ownHalf(s) && s.players.every((p) => p.x > TL.ZONE + p.r && p.x < TL.W - TL.ZONE - p.r), 'in their own halves, outside the zones');
    s.players.forEach((p, i) => s.players.forEach((q, j) => assert.ok(i >= j || gap(p, q) > 0, 'nobody stands on another player')));
    assert.equal(sides[s.ball.held], 0);
    assert.equal(sides[TL.newMatch(sides, TL.TIME, red).ball.held], 1);
  }
  const edges = (sides) => TL.newMatch(sides, TL.TIME, cream).players.map((p) => +p.edge.toFixed(3));
  assert.deepEqual(edges([0, 0, 0, 1]), [1, 1, 1, 1.135], 'the smaller team is a little quicker');
  assert.deepEqual(edges([1, 0, 1, 0]), [1, 1, 1, 1]);
  assert.deepEqual([...new Set(edges([0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1]))], [1, 1.045], 'and only a little in a big game: speed counts for a lot in a game of tag');
});

test('try line: the button refuses what is not there; the carrier passes the way the stick points and everyone else dashes', () => {
  const s = TL.newMatch([0, 1], TL.TIME, cream), [a, b] = s.players;
  for (const who of [-1, 2, 0.5, 'x', null, undefined]) assert.equal(TL.press(s, who), false);
  assert.equal(s.ball.held, 0);
  steer(a, 0, -1); // up the pitch
  TL.step(s, DT);
  steer(a, 0, 0);
  assert.equal(TL.press(s, 0), 'pass');
  assert.ok(s.ball.held === -1 && Math.abs(s.ball.vx) < 1e-9 && s.ball.vy < -10, 'the ball flies fast, the way the stick pointed');
  assert.equal(TL.press(s, 0), 'dash', 'without the ball the button is a dash');
  assert.equal(TL.press(s, 0), false, 'and the next dash has to wait');
  assert.equal(TL.press(s, 1), 'dash');
  let e = run(TL, s, 0.2);
  assert.ok(s.ball.held === -1 && e.caught === -1, 'the ball leaves the passer: it is not theirs again at once');

  Object.assign(a, { dash: 0, vx: 0, vy: 0 });
  Object.assign(s.ball, { x: a.x + 1.5, y: a.y, vx: 0, vy: 0 }); // a ball that lies on the pitch is taken by a touch
  steer(a, 1, 0);
  for (let k = 0; k < 60 && s.ball.held < 0; k++) e = TL.step(s, DT);
  assert.deepEqual([e.caught, s.ball.held], [0, 0]);
  steer(a, 0, 0);
  assert.equal(TL.press(s, 1), false, 'the other player dashed a moment ago');

  s.pause = 1;
  assert.equal(TL.press(s, 0), false, 'no pass in the rest after a try');
  s.pause = 0; a.stand = 0.5;
  assert.equal(TL.press(s, 0), false, 'and none from a player who stands after a tag');
  a.stand = 0; s.t = s.time;
  assert.equal(TL.press(s, 0), false, 'and none after the match');
  assert.equal(steer(s.players[2], 1, 0), false);
  assert.equal(steer(b, 1, NaN), false);
});

test('try line: a pass belongs to the first player it touches, team-mate or not, and the carrier is slower', () => {
  const s = TL.newMatch([0, 0, 1], TL.TIME, cream), [a, mate, foe] = s.players;
  Object.assign(a, { x: 5, y: 4.5, a: 0 }); Object.assign(mate, { x: 9, y: 4.5 }); Object.assign(foe, { x: 14, y: 8 });
  assert.equal(s.ball.held, 0);
  TL.press(s, 0);
  let e = until(TL, s, 'caught', 2);
  assert.deepEqual([e.caught, s.ball.held, mate.safe], [1, 1, 0], 'a team-mate takes the pass');

  Object.assign(foe, { x: 7, y: 4.5 }); // now an opponent stands in the way of the pass back
  mate.a = Math.PI;
  TL.press(s, 1);
  e = until(TL, s, 'caught', 2);
  assert.deepEqual([e.caught, s.ball.held, foe.safe], [2, 2, TL.SAFE], 'an opponent picks it off, and is safe for a moment');

  Object.assign(foe, { x: 12, y: 2 }); Object.assign(a, { x: 3, y: 7 }); Object.assign(mate, { x: 8, y: 8 });
  steer(foe, 0, 1); steer(a, 0, -1); // the same way at full tilt, one with the ball and one without
  run(TL, s, 1);
  assert.ok(Math.abs((foe.y - 2) / (7 - a.y) - 0.85 * foe.edge) < 0.01, 'the carrier walks at 85 percent (and the one Red player is a little quicker than the two Cream)');
});

test('try line: a defender who touches the carrier takes the ball; the carrier stands and the new carrier is safe for a moment', () => {
  const s = TL.newMatch([0, 1, 0], TL.TIME, cream), [a, foe, mate] = s.players;
  const beside = (p, q) => Object.assign(p, { x: q.x + q.r + p.r + 0.04, y: q.y }); // near enough to count as a touch
  beside(mate, a);
  assert.equal(TL.step(s, DT).tag, -1, 'a team-mate takes nothing');
  mate.y = 8.3;
  beside(foe, a);
  const e = TL.step(s, DT);
  assert.deepEqual([e.tag, e.from, s.ball.held, s.tags], [1, 0, 1, [0, 1, 0]]);
  assert.deepEqual([a.stand, foe.safe], [TL.STAND, TL.SAFE]);

  const x = a.x;
  steer(a, -1, 0);
  for (let k = 0; k < (TL.SAFE - 0.1) / DT; k++) { beside(mate, foe); assert.equal(TL.step(s, DT).tag, -1, 'the new carrier cannot be tagged yet'); }
  assert.equal(a.x, x, 'the tagged player stands');
  let back;
  for (let k = 0; k < 0.3 / DT && !(back?.tag >= 0); k++) { beside(mate, foe); back = TL.step(s, DT); }
  assert.deepEqual([back.tag, back.from, s.ball.held, s.tags], [2, 1, 2, [0, 1, 1]], 'then they can');
  run(TL, s, 0.4);
  assert.ok(a.x < x, 'and after a second the tagged player walks again');
});

test('try line: the ball carried into the other zone is a try and the other team starts; a ball taken inside the zone must be carried over the line', () => {
  const s = TL.newMatch([0, 1, 0, 1], TL.TIME, cream), [a, , mate] = s.players;
  Object.assign(a, { x: TL.W - TL.ZONE - 0.4, y: 0.8 });
  steer(a, 1, 0);
  let e = until(TL, s, 'try', 2);
  assert.deepEqual([e.try, e.by, e.done], [0, 0, false]);
  assert.deepEqual([s.score, s.tries, s.pause], [[1, 0], [1, 0, 0, 0], TL.PAUSE]);
  assert.ok(ownHalf(s) && s.ball.held === 1, 'everyone is back, and a Red player has the ball');
  const x = a.x;
  run(TL, s, TL.PAUSE - 0.1);
  assert.equal(a.x, x, 'nobody moves in the rest after a try');
  steer(a, 0, 0);
  run(TL, s, 0.2);

  Object.assign(s.players[1], { x: TL.ZONE + 0.4, y: 8.2 }); // Red carries it into the left zone
  steer(s.players[1], -1, 0);
  e = until(TL, s, 'try', 2);
  assert.deepEqual([e.try, e.by, s.score, s.ball.held], [1, 1, [1, 1], 2], 'the Cream players take turns to start: now the second one');
  steer(s.players[1], 0, 0);
  s.pause = 0;

  Object.assign(mate, { x: TL.W - TL.ZONE - 3, y: 4.5, a: 0 }); // a pass to a team-mate who waits inside the zone
  Object.assign(a, { x: TL.W - TL.ZONE / 2, y: 4.5 });
  assert.equal(TL.press(s, 2), 'pass');
  e = until(TL, s, 'caught', 2);
  assert.deepEqual([e.caught, e.try, s.ball.held], [0, -1, 0]);
  assert.equal(run(TL, s, 0.5).try, -1, 'a ball caught inside the zone is no try');
  steer(a, -1, 0);
  for (let k = 0; k < 60 && a.x > TL.W - TL.ZONE; k++) assert.equal(TL.step(s, DT).try, -1);
  steer(a, 1, 0);
  e = until(TL, s, 'try', 2);
  assert.deepEqual([e.try, e.by, s.score, s.tries], [0, 0, [2, 1], [2, 1, 0, 0]], 'out of the zone and over the line again: a try');

  const gone = (who) => who === 1; // the Red player whose turn it is has lost their phone: the other one starts
  Object.assign(mate, { x: TL.W - TL.ZONE - 0.4, y: 8 });
  s.pause = 0; s.turn = [0, 0];
  s.ball.held = 2; s.ball.live = true;
  steer(mate, 1, 0);
  for (let k = 0; k < 120 && e.by !== 2; k++) e = TL.step(s, DT, gone);
  assert.deepEqual([e.try, e.by, s.ball.held], [0, 2, 3]);
});

test('try line: when the time is up the team with more tries wins, and level is a draw', () => {
  const s = TL.newMatch([0, 1, 1], 1, red);
  assert.equal(run(TL, s, 0.9).done, false);
  assert.equal(run(TL, s, 0.2).done, true);
  assert.deepEqual(TL.order(s), [[0, 1, 2]]);
  s.score = [1, 2];
  assert.deepEqual(TL.order(s), [[1, 2], [0]]);
  s.score = [3, 2];
  assert.deepEqual(TL.order(s), [[0], [1, 2]]);
});

test('try line: whole matches with random phones end by themselves, for 2, for 12 and for uneven teams', () => {
  const even = (n) => Array.from({ length: n }, (_, who) => who % 2);
  [even(2), even(12), [0, 0, 0, 1], [1, ...Array(11).fill(0)], [0, 1, 1]].forEach((sides, k) => {
    const rnd = seeded(k + 41), s = randomMatch(TL, TL.newMatch(sides, TL.TIME, rnd), rnd, TL.TIME + 0.1);
    assert.equal(s.tries.reduce((a, b) => a + b), s.score[0] + s.score[1], 'every try has its scorer');
    assert.ok(s.ball.held >= -1 && s.ball.held < sides.length && s.ball.x >= 0 && s.ball.x <= TL.W && s.ball.y >= 0 && s.ball.y <= TL.H, 'the ball is on the pitch');
    randomMatch(TL, TL.newMatch(sides, 8, rnd), rnd, 8.1); // the quick game: 8 seconds whatever happens
  });
});
