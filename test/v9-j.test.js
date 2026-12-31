// The rules of batch J: Sheep Dog, Crowd, Cat and Mice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as SD from '../games/sheep-dog/rules.js';
import * as CR from '../games/crowd/rules.js';
import * as CM from '../games/cat-and-mice/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const run = (seconds, fn) => { for (let k = 0; k < Math.round(seconds / DT); k++) fn(k); };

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

// ---------- Sheep Dog ----------

test('sheep dog: the flock, the pens and the inputs', () => {
  assert.deepEqual([2, 3, 4, 5, 6].map(SD.flockOf), [14, 18, 24, 30, 30]);
  for (let n = 2; n <= 6; n++) {
    const s = SD.newRound(n, false, seeded(n));
    assert.equal(s.sheep.length, SD.flockOf(n));
    assert.equal(s.pens.length, n);
    s.pens.forEach((p, who) => {
      assert.ok(p.x0 >= 0 && p.x1 <= SD.W && (p.y0 === 0 || p.y1 === SD.H), 'a pen stands at the edge, on the field');
      assert.ok(s.pens.every((q, k) => k === who || q.top !== p.top || q.x0 >= p.x1 + 1 || p.x0 >= q.x1 + 1), 'pens stand clear of each other');
      assert.equal(SD.penAt(s, s.dogs[who].x, s.dogs[who].y), who, 'a dog starts in its own pen');
    });
    assert.ok(s.sheep.every((sh) => SD.penAt(s, sh.x, sh.y) < 0 && s.dogs.every((d) => Math.hypot(d.x - sh.x, d.y - sh.y) > SD.FEAR)), 'the flock starts loose, out of every dog\'s reach');
  }
  const s = SD.newRound(2, false, seeded(3));
  for (const bad of [['x', 0], [0, NaN], [undefined, 1], [Infinity, 0], [null, null]]) assert.equal(SD.drive(s, 0, ...bad), false);
  assert.equal(SD.drive(s, 7, 0, 1), false, 'no such dog');
  assert.equal(SD.drive(s, 0, 30, 0), true);
  assert.equal(s.dogs[0].sx, 1, 'a push past full tilt is full tilt');
  assert.equal(SD.bark(s, 9), false);
  assert.equal(SD.bark(s, 0), true);
  assert.equal(SD.bark(s, 0), false, 'not twice in a row');
  SD.drive(s, 0, 0, 0);
  run(SD.BARK_WAIT + 0.1, () => SD.step(s, DT));
  assert.equal(SD.bark(s, 0), true, 'again after the wait');
});

test('sheep dog: sheep run from a dog, settle in a pen, and a bark makes them bolt', () => {
  const s = SD.newRound(2, false, seeded(5)); // player 0 has the pen in the middle of the top edge
  const [dog, other] = s.dogs, sheep = s.sheep[0], far = s.sheep[1];
  s.sheep.length = 2;
  Object.assign(sheep, { x: 8, y: 3.2 }); Object.assign(far, { x: 1, y: 4.5 });
  Object.assign(dog, { x: 8, y: 4.6 });
  SD.drive(s, 0, 0, -1);
  run(2.5, () => SD.step(s, DT));
  assert.equal(sheep.pen, 0, 'driven up into the pen');
  assert.deepEqual(s.count, [1, 0]);
  assert.deepEqual([far.x, far.y], [1, 4.5], 'a sheep with no dog near does not move');
  assert.ok(sheep.y >= SD.SHEEP - 1e-9 && dog.y > sheep.y, 'the edge of the field stops it');
  SD.drive(s, 0, 0, 1);
  run(1.5, () => SD.step(s, DT));
  SD.drive(s, 0, 0, 0);
  run(1, () => SD.step(s, DT));
  const at = [sheep.x, sheep.y];
  run(2, () => SD.step(s, DT));
  assert.ok(Math.hypot(sheep.x - at[0], sheep.y - at[1]) < 0.01 && sheep.pen === 0, 'it has settled in the pen');
  assert.deepEqual(SD.order(s), [[0], [1]]);
  Object.assign(other, { x: sheep.x - 0.7, y: sheep.y }); // the other dog comes into the pen beside it
  run(2, () => SD.step(s, DT));
  assert.ok(Math.hypot(sheep.x - at[0], sheep.y - at[1]) > 0.5, 'until a dog comes close');

  // The same chase, with and without a bark: the barked sheep gets further.
  const dash = (barks) => {
    const t = SD.newRound(2, false, seeded(5));
    t.sheep.length = 1;
    Object.assign(t.sheep[0], { x: 5, y: 4.5 }); Object.assign(t.dogs[0], { x: 3.5, y: 4.5 }); Object.assign(t.dogs[1], { x: 15, y: 8 });
    if (barks) SD.bark(t, 0);
    run(SD.BARK_TIME, () => SD.step(t, DT));
    return t.sheep[0].x;
  };
  assert.ok(dash(true) > dash(false) + 1, 'a bark makes a sheep bolt');
  const t = SD.newRound(2, false, seeded(5));
  Object.assign(t.sheep[0], { x: 12, y: 4.5 }); Object.assign(t.dogs[0], { x: 3, y: 4.5 });
  SD.bark(t, 0);
  assert.equal(t.sheep[0].rush, 0, 'a bark does not carry across the field');
  assert.deepEqual(SD.order({ count: [2, 5, 2, 0] }), [[1], [0, 2], [3]], 'equal pens share a place');
});

test('sheep dog: a whole game with random sticks and barks ends by itself, for 2 and for 6 players', () => {
  for (const [n, quick] of [[2, false], [6, false], [3, true], [5, false]]) {
    const rnd = seeded(40 + n);
    wholeGame(n, 1, () => {
      const s = SD.newRound(n, quick, rnd);
      let steps = 0;
      for (let done = false; !done; steps++) {
        assert.ok(steps < 95 * 60, 'the time limit ends it');
        if (steps % 20 === 0) for (let who = 0; who < n; who++) { SD.drive(s, who, rnd() * 2 - 1, rnd() * 2 - 1); if (rnd() < 0.2) SD.bark(s, who); }
        done = SD.step(s, DT).done;
      }
      assert.ok(Math.abs(steps * DT - (quick ? 8 : 90)) < 0.1, 'it lasts as long as it says');
      for (const b of [...s.dogs, ...s.sheep]) assert.ok(b.x >= 0 && b.x <= SD.W && b.y >= 0 && b.y <= SD.H && Number.isFinite(b.x + b.y), 'nothing leaves the field');
      assert.equal(s.count.reduce((a, b) => a + b), s.sheep.filter((sh) => sh.pen >= 0).length);
      return SD.order(s);
    });
  }
});

// ---------- Crowd ----------

// A round with only the players' walkers in it, each put at [x, y, the way it faces].
function players(spots) {
  const s = CR.newRound(spots.length, false, seeded(11));
  s.walkers = s.seats.map((k) => s.walkers[k]);
  s.seats = s.seats.map((_, who) => who);
  spots.forEach(([x, y, a = 0], who) => Object.assign(s.walkers[who], { x, y, a }));
  return s;
}
// A stranger who stands at (x, y) for the whole test.
function stranger(s, x, y) {
  s.walkers.push({ x, y, r: CR.R, vx: 0, vy: 0, sx: 0, sy: 0, a: 0, who: -1, walking: false, wait: 1e9, tx: x, ty: y });
  return s.walkers.length - 1;
}

test('crowd: the walkers, the stick and the one pace', () => {
  assert.deepEqual([3, 6, 7, 10].map(CR.crowdOf), [30, 30, 32, 38]);
  for (const n of [3, 10]) {
    const s = CR.newRound(n, false, seeded(n));
    assert.equal(s.walkers.length, CR.crowdOf(n));
    assert.equal(new Set(s.seats).size, n, 'every player has a walker of their own');
    s.seats.forEach((k, who) => assert.equal(s.walkers[k].who, who));
    assert.equal(s.walkers.filter((w) => w.who < 0).length, CR.crowdOf(n) - n);
    assert.ok(s.walkers.every((w) => w.x >= CR.R && w.x <= CR.W - CR.R && w.y >= CR.R && w.y <= CR.H - CR.R));
  }
  assert.notDeepEqual(CR.newRound(5, false, seeded(1)).seats, CR.newRound(5, false, seeded(2)).seats, 'the walkers are dealt by chance');
  const s = players([[2, 4.5], [2, 1], [2, 8]]);
  for (const bad of [['x', 0], [0, NaN], [undefined, 1], [Infinity, 0], [null, null]]) assert.equal(CR.steer(s, 0, ...bad), false);
  assert.equal(CR.steer(s, 3, 1, 0), false, 'no such player');
  assert.equal(CR.steer(s, 0, 0.2, 0), true);
  run(1, () => CR.step(s, DT));
  assert.equal(s.walkers[0].x, 2, 'a small push of the stick stands still');
  CR.steer(s, 0, 0.5, 0); CR.steer(s, 1, 40, 0);
  run(2, () => CR.step(s, DT));
  assert.ok(Math.abs(s.walkers[0].x - s.walkers[1].x) < 1e-9, 'half a push and a hard push walk at the same pace');
  assert.ok(s.walkers[0].x > 2 + CR.PACE * 1.8 && s.walkers[0].x < 2 + CR.PACE * 2);
  assert.equal(s.walkers[0].a, 0, 'a walker faces the way it walks');
  CR.steer(s, 0, 0, -1);
  run(0.5, () => CR.step(s, DT));
  assert.ok(Math.abs(s.walkers[0].a + Math.PI / 2) < 0.05);
});

test('crowd: touching the four lamp posts wins the round', () => {
  const [px, py] = CR.POSTS[0];
  const s = players([[px + 2, py], [8, 4.5], [8, 8]]);
  CR.steer(s, 0, -1, 0);
  const seen = [];
  run(1.5, () => seen.push(...CR.step(s, DT).touched));
  assert.deepEqual(seen, [[0, 0]], 'the post is touched once');
  assert.deepEqual(s.players[0].got, [true, false, false, false]);
  assert.deepEqual(s.players[1].got, [false, false, false, false], 'and only for the player who touched it');
  assert.equal(CR.postsOf(s, 0), 1);
  assert.ok(Math.hypot(s.walkers[0].x - px, s.walkers[0].y - py) >= CR.R + CR.POST_R - 1e-9, 'a walker does not walk through a post');
  s.players[0].got = [true, true, false, true];
  s.players[2].got = [true, false, false, false];
  Object.assign(s.walkers[0], { x: CR.POSTS[2][0] + 1.5, y: CR.POSTS[2][1] });
  let done = false, steps = 0;
  for (; !done && steps < 120; steps++) done = CR.step(s, DT).done;
  assert.ok(done && steps > 5 && steps < 60, 'the fourth post ends the round');
  assert.deepEqual(CR.order(s), [[0], [2], [1]], 'then the others by their posts');
});

test('crowd: Point finds the walker nearest in front; a player is out, a stranger puts you out', () => {
  const s = players([[5, 4.5, 0], [7, 4.5], [5, 8]]);
  stranger(s, 4, 4.5); // behind player 0
  stranger(s, 5.5, 2.5); // far off to the side: outside the cone
  assert.equal(CR.point(s, 5), false, 'no such player');
  assert.deepEqual(CR.point(s, 0), { at: 1, hit: 1, out: 1 }, 'the player in front, not the stranger behind');
  assert.equal(s.players[1].alive, false);
  assert.equal(s.players[0].alive, true, 'right: you keep your shot');
  assert.deepEqual(s.shot, { from: 0, at: 1, t: s.t });
  assert.equal(CR.point(s, 0), false, 'not twice in one moment');
  assert.equal(CR.point(s, 1), false, 'a player who is out cannot point');
  CR.steer(s, 1, 1, 0);
  run(CR.POINT_WAIT + 0.1, () => CR.step(s, DT));
  assert.equal(s.walkers[1].x, 7, 'and stands where they were found');
  assert.deepEqual(CR.point(s, 0), { at: -1, hit: -1, out: -1 }, 'nobody in front now: the player who is out does not count');
  assert.deepEqual(s.outs, [1]);
  const near = stranger(s, 6.5, 5.5); // 45 degrees off straight ahead: still in front
  stranger(s, 8.5, 4.5); // straight ahead but further
  assert.deepEqual(CR.point(s, 0), { at: near, hit: -1, out: 0 }, 'a stranger: you are out');
  assert.deepEqual(s.outs, [1, 0]);
  assert.equal(CR.point(s, 2), false, 'the last player left cannot point: somebody always stays in');
  assert.equal(CR.step(s, DT).done, true, 'one player left: the round is over');
  assert.deepEqual(CR.order(s), [[2], [0], [1]], 'the last one out is ahead of the first');

  const far = players([[2, 4.5, 0], [2 + CR.REACH + 0.5, 4.5], [2, 8]]);
  assert.deepEqual(far.outs.length + CR.point(far, 0).at, -1, 'out of reach is nobody');
  far.walkers[0].a = Math.PI; // facing the other way: toward the wall
  far.walkers[1].x = 3;
  assert.equal(CR.point(far, 0).at, -1, 'behind you is not in front');
});

test('crowd: strangers stroll, stand and visit the lamp posts, and the clock ends a round', () => {
  const rnd = seeded(21), s = CR.newRound(3, false, rnd);
  const start = s.walkers.map((w) => [w.x, w.y]), visited = new Set(), stood = new Set();
  let steps = 0;
  for (let done = false; !done; steps++) {
    assert.ok(steps < 91 * 60, 'the time limit ends it');
    done = CR.step(s, DT, rnd).done;
    s.walkers.forEach((w, k) => {
      if (w.who >= 0) return;
      if (CR.POSTS.some(([x, y]) => Math.hypot(w.x - x, w.y - y) < CR.TOUCH)) visited.add(k);
      if (Math.hypot(w.vx, w.vy) < 0.01) stood.add(k);
    });
  }
  assert.ok(Math.abs(steps * DT - 90) < 0.1, 'nobody steers: the round lasts its 90 seconds');
  const strangers = s.walkers.flatMap((w, k) => (w.who < 0 ? [k] : []));
  assert.ok(strangers.every((k) => Math.hypot(s.walkers[k].x - start[k][0], s.walkers[k].y - start[k][1]) > 0 && stood.has(k)), 'every stranger walks and every stranger stands');
  assert.ok(visited.size > strangers.length / 2, 'most strangers come by a lamp post');
  assert.ok(s.walkers.every((w) => w.x >= CR.R - 1e-9 && w.x <= CR.W - CR.R + 1e-9 && w.y >= CR.R - 1e-9 && w.y <= CR.H - CR.R + 1e-9), 'nobody leaves the field');
  s.seats.forEach((k) => assert.ok(Math.hypot(s.walkers[k].vx, s.walkers[k].vy) < 1e-9, 'a player\'s walker stands until it is steered'));
  everyone(CR.order(s), 3);
  const quick = CR.newRound(3, true, rnd);
  run(7.9, () => assert.equal(CR.step(quick, DT, rnd).done, false));
  run(0.2, () => CR.step(quick, DT, rnd));
  assert.equal(CR.step(quick, DT, rnd).done, true, 'the quick round ends within 8 seconds');
});

test('crowd: a whole game with random sticks and points ends by itself, for 3 and for 10 players', () => {
  for (const [n, quick] of [[3, false], [10, false], [4, true]]) {
    const rnd = seeded(60 + n);
    wholeGame(n, quick ? 1 : 3, () => {
      const s = CR.newRound(n, quick, rnd);
      let steps = 0;
      for (let done = false; !done; steps++) {
        assert.ok(steps < 91 * 60, 'the time limit ends it');
        if (steps % 20 === 0) for (let who = 0; who < n; who++) { CR.steer(s, who, rnd() * 2 - 1, rnd() * 2 - 1); if (rnd() < 0.02) CR.point(s, who); }
        done = CR.step(s, DT, rnd).done;
      }
      assert.ok(s.players.some((p) => p.alive), 'somebody is always left');
      assert.equal(s.outs.length, s.players.filter((p) => !p.alive).length);
      return CR.order(s);
    });
  }
});

// ---------- Cat and Mice ----------

// A round in an empty hall: no walls inside, the cat awake, and no cheese or catnip but what the test puts there.
function hall(n, cat = 0) {
  const s = CM.newRound(n, cat, false, seeded(31));
  s.maze.right.forEach((row) => row.fill(false)); s.maze.down.forEach((row) => row.fill(false));
  Object.assign(s, { cheese: [], nips: [], sleep: 0 });
  return s;
}
const put = (p, x, y) => Object.assign(p, { x, y, px: x, py: y, to: null, dir: -1, want: -1 });

test('cat and mice: every square of a maze can be reached and none is a dead end; a round starts fair', () => {
  const rnd = seeded(9);
  for (let k = 0; k < 40; k++) {
    const m = CM.newMaze(rnd), seen = new Set(['0,0']), todo = [[0, 0]];
    while (todo.length) {
      const [x, y] = todo.pop();
      const ways = [0, 1, 2, 3].filter((d) => CM.open(m, x, y, d));
      assert.ok(ways.length >= 2, 'a mouse always has a way on');
      for (const d of ways) {
        const nx = x + CM.DIRS[d][0], ny = y + CM.DIRS[d][1];
        assert.ok(nx >= 0 && ny >= 0 && nx < CM.COLS && ny < CM.ROWS, 'no way out of the maze');
        assert.ok(CM.open(m, nx, ny, (d + 2) % 4), 'a way is open from both sides');
        if (!seen.has(`${nx},${ny}`)) { seen.add(`${nx},${ny}`); todo.push([nx, ny]); }
      }
    }
    assert.equal(seen.size, CM.COLS * CM.ROWS, 'no square is walled off');
  }
  assert.deepEqual([3, 4, 5, 8].map(CM.onMap), [3, 3, 4, 5], 'more mice, more cheese in the maze at once');
  assert.deepEqual([3, 4, 5, 8].map(CM.stockOf), [14, 14, 18, 22]);
  for (let n = 3; n <= 8; n++) for (let cat = 0; cat < Math.min(n, 4); cat++) {
    const s = CM.newRound(n, cat, false, rnd), c = s.pieces[cat];
    assert.equal(s.sleep, CM.FIRST_NAP, 'the cat starts asleep');
    assert.equal(new Set(s.pieces.map((p) => `${p.x},${p.y}`)).size, n, 'every piece has its own square');
    assert.ok(s.pieces.every((p, who) => who === cat || Math.abs(p.x - c.x) + Math.abs(p.y - c.y) >= 4), 'the mice start away from the cat');
    assert.equal(s.cheese.length, CM.onMap(n));
    assert.equal(CM.cheeseLeft(s), CM.stockOf(n));
    assert.equal(new Set([...s.cheese, ...s.nips].map(([x, y]) => `${x},${y}`)).size, CM.onMap(n) + 2, 'cheese and catnip each on a square of their own');
    assert.ok(s.cheese.every(([x, y]) => s.pieces.every((p, who) => who === cat || Math.abs(p.x - x) + Math.abs(p.y - y) >= 4)), 'no cheese beside a mouse at the start');
  }
});

test('cat and mice: a piece keeps going the way it was sent, turns at a square, stops at a wall', () => {
  const s = hall(3), [cat, mouse] = s.pieces;
  for (const bad of ['x', 4, -2, 1.5, NaN, undefined, null, [1]]) assert.equal(CM.turn(s, 1, bad), false, String(bad));
  assert.equal(CM.turn(s, 3, 1), false, 'no such player');
  put(cat, 0, 7); put(mouse, 2, 2); put(s.pieces[2], 14, 0);
  assert.equal(CM.turn(s, 1, 1), true);
  assert.equal(CM.turn(s, 0, 1), true);
  run(1, () => CM.step(s, DT));
  assert.ok(Math.abs(mouse.px - (2 + CM.MOUSE_SPEED)) < 1e-6 && mouse.py === 2, 'one swipe, and it walks on');
  assert.ok(Math.abs(cat.px - CM.CAT_SPEED) < 1e-6 && cat.px > mouse.px - 2, 'the cat is a little faster');
  CM.turn(s, 1, 0); // asked between two squares: taken at the next square
  run(0.25, () => CM.step(s, DT));
  assert.equal(mouse.px, 6);
  assert.ok(Math.abs(mouse.py - 1) < 1e-6);
  run(1, () => CM.step(s, DT));
  assert.deepEqual([mouse.px, mouse.py, mouse.to], [6, 0, null], 'the edge of the maze stops it');
  s.maze.down[0][6] = true; // a wall under its square
  CM.turn(s, 1, 2);
  run(0.5, () => CM.step(s, DT));
  assert.deepEqual([mouse.px, mouse.py], [6, 0], 'a wall stops it');
  CM.turn(s, 1, 3);
  run(0.1, () => CM.step(s, DT));
  CM.turn(s, 1, 1); // about turn between two squares: at once
  CM.step(s, DT);
  assert.ok(mouse.px > 6 - 0.4 && mouse.dir === 1);
  run(0.2, () => CM.step(s, DT));
  assert.ok(mouse.px > 6 && mouse.px < 7, 'back through the square it came from, and on');
  CM.turn(s, 1, -1);
  run(1, () => CM.step(s, DT));
  assert.deepEqual([mouse.px, mouse.py, mouse.dir], [7, 0, -1], 'told to stand, it stands at the next square');
  put(mouse, 3, 0); s.maze.right[0][3] = true; // walking right along the top with a turn down asked for: on at the wall, down at the first gap
  s.maze.down[0][3] = true;
  CM.turn(s, 1, 3); CM.step(s, DT); CM.turn(s, 1, 2);
  run(2, () => CM.step(s, DT));
  assert.deepEqual([mouse.px, mouse.py], [2, CM.ROWS - 1], 'a turn asked for early is taken where that way is open');
});

test('cat and mice: mice eat the cheese, catnip puts the cat to sleep, the cat catches by touch', () => {
  const rnd = seeded(4), s = hall(4), [cat, a, b, c] = s.pieces;
  put(cat, 0, 7); put(a, 2, 2); put(b, 14, 0); put(c, 14, 4);
  Object.assign(s, { cheese: [[4, 2], [13, 7]], nips: [[6, 2]], stock: 1 });
  CM.turn(s, 1, 1);
  let seen = { ate: [], nip: -1 };
  run(0.6, () => { const e = CM.step(s, DT, rnd); seen.ate.push(...e.ate); });
  assert.deepEqual(seen.ate, [1]);
  assert.equal(a.cheese, 1);
  assert.equal(s.stock, 0, 'a new piece comes from the stock');
  assert.equal(s.cheese.length, 2);
  assert.ok(!s.cheese.some(([x, y]) => x === 4 && y === 2), 'the eaten piece is gone');
  assert.equal(CM.cheeseLeft(s), 2);
  CM.turn(s, 0, 1);
  run(0.6, () => { const e = CM.step(s, DT, rnd); if (e.nip >= 0) seen.nip = e.nip; });
  assert.equal(seen.nip, 1, 'the mouse reached the catnip');
  assert.deepEqual(s.nips, []);
  assert.ok(s.sleep > CM.NAP - 0.3 && cat.px > 1 && cat.px < 3, 'the cat was on its way, and sleeps');
  const at = cat.px;
  put(a, 0, 7); CM.turn(s, 1, 1); // the mouse walks right through the sleeping cat
  let woke = 0;
  run(CM.NAP - 0.5, () => { const e = CM.step(s, DT, rnd); woke += e.woke; assert.deepEqual(e.caught, []); });
  assert.equal(cat.px, at, 'asleep, it does not move');
  assert.equal(woke, 0);
  assert.ok(a.px > cat.px + 3 && a.free);
  run(0.5, () => { woke += CM.step(s, DT, rnd).woke; });
  assert.equal(woke, 1, 'it wakes once');
  assert.ok(cat.px > at, 'and walks on');
  put(a, 0, 0);
  run(3, () => CM.step(s, DT, rnd));
  assert.equal(cat.px, 14);
  assert.ok(s.cheese.some(([x, y]) => x === 13 && y === 7) && cat.cheese === 0, 'the cat eats no cheese');

  // The cat runs along a row with two mice standing in it; the third stands elsewhere.
  put(cat, 2, 5); put(a, 5, 5); put(b, 9, 5); put(c, 9, 1);
  CM.turn(s, 0, 1);
  const caught = [];
  let done = false;
  run(2, () => { const e = CM.step(s, DT, rnd); caught.push(...e.caught); done ||= e.done; });
  assert.deepEqual(caught, [1, 2], 'caught by touch, in turn');
  assert.deepEqual(s.caught, [1, 2]);
  assert.equal(done, false);
  CM.turn(s, 1, 0);
  run(0.5, () => CM.step(s, DT, rnd));
  assert.deepEqual([a.px, a.py, a.free], [a.px, 5, false], 'a caught mouse stays out');
  assert.deepEqual(CM.order(s), [[3], [0], [1], [2]], 'the free mouse, the cat, then the caught mice by cheese');
  put(cat, 9, 3); CM.turn(s, 0, 0);
  for (let k = 0; k < 60 && !done; k++) done = CM.step(s, DT, rnd).done;
  assert.ok(done && !c.free, 'every mouse caught: the round is over');
  assert.deepEqual(CM.order(s), [[0], [1], [2, 3]], 'and the cat is first');
});

test('cat and mice: the round ends when the cheese is gone, or on the clock; the order of a round', () => {
  const s = hall(3), [cat, a] = s.pieces;
  put(cat, 7, 4); put(a, 2, 2);
  Object.assign(s, { cheese: [[3, 2]], stock: 0 });
  CM.turn(s, 1, 1);
  let done = false, steps = 0;
  for (; !done && steps < 60; steps++) done = CM.step(s, DT).done;
  assert.ok(done && steps < 20 && a.cheese === 1, 'the last piece of cheese ends it');
  assert.deepEqual(CM.order(s), [[1], [2], [0]]);
  for (const [quick, limit] of [[false, 60], [true, 8]]) {
    const t = CM.newRound(3, 1, quick, seeded(2));
    for (done = false, steps = 0; !done; steps++) { assert.ok(steps < 61 * 60); done = CM.step(t, DT).done; }
    assert.ok(Math.abs(steps * DT - limit) < 0.1, 'nobody moves: the clock ends it');
    assert.deepEqual(CM.order(t), [[0, 2], [1]], 'free mice with equal cheese share, ahead of the cat');
  }
  const o = CM.newRound(6, 2, false, seeded(3));
  [3, 5, 0, 4, 4, 5].forEach((cheese, who) => { o.pieces[who].cheese = cheese; });
  o.pieces[3].free = o.pieces[4].free = false;
  assert.deepEqual(CM.order(o), [[1, 5], [0], [2], [3, 4]]);
});

test('cat and mice: a whole game with random swipes ends by itself, for 3 and for 8 players', () => {
  for (const [n, quick] of [[3, false], [8, false], [5, true]]) {
    const rnd = seeded(80 + n), rounds = quick ? 1 : Math.min(n, 4);
    wholeGame(n, rounds, (k) => {
      const s = CM.newRound(n, (k - 1) % n, quick, rnd);
      let steps = 0;
      for (let done = false; !done; steps++) {
        assert.ok(steps <= (quick ? 8 : 60) * 60 + 1, 'the time limit ends it');
        if (steps % 12 === 0) for (let who = 0; who < n; who++) if (rnd() < 0.5) CM.turn(s, who, Math.floor(rnd() * 5) - 1);
        done = CM.step(s, DT, rnd).done;
      }
      for (const p of s.pieces) assert.ok(p.px >= 0 && p.px <= CM.COLS - 1 && p.py >= 0 && p.py <= CM.ROWS - 1, 'nobody leaves the maze');
      assert.equal(s.pieces.reduce((sum, p) => sum + p.cheese, 0) + CM.cheeseLeft(s), quick ? 6 : CM.stockOf(n), 'no cheese is lost');
      return CM.order(s);
    });
  }
});
