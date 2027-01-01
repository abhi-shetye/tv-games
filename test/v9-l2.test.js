// Team play in four games that are also played everyone for themselves: Snake Arena, Light Trails, Bomb Maze
// and Chalk Circuit. sides: 0 (the Cream team) or 1 (the Red team) for each player, as ctx.sides gives them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as SN from '../games/snake-arena/rules.js';
import * as BM from '../games/bomb-maze/rules.js';
import * as C from '../games/chalk-circuit/rules.js';
import { TRACKS } from '../games/chalk-circuit/tracks.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const alive = (...up) => up.map((a) => ({ alive: !!a }));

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

// The splits every team game must take: one against one, the most players, and uneven teams.
const splits = (most) => [[0, 1], Array.from({ length: most }, (_, who) => who % 2), [0, 0, 0, 1], [1, 0]];

// ---------- Snake Arena and Light Trails ----------

test('snake arena in teams: the round goes on while both teams have a snake, and the team that is left takes it', () => {
  assert.equal(SN.teamRound(alive(1, 1, 1), [0, 1, 0]), null);
  assert.equal(SN.teamRound(alive(0, 1, 1), [0, 1, 0]), null, 'a team that lost one snake plays on');
  assert.deepEqual(SN.teamRound(alive(1, 0, 1), [0, 1, 0]), [[0, 2], [1]]);
  assert.deepEqual(SN.teamRound(alive(0, 1, 0), [0, 1, 0]), [[1], [0, 2]]);
  assert.deepEqual(SN.teamRound(alive(1, 0, 0), [0, 1, 0]), [[0, 2], [1]], 'a team-mate who is out wins with the team');
  assert.deepEqual(SN.teamRound(alive(0, 0, 0), [0, 1, 0]), [[0, 1, 2]], 'the last snakes of both teams out at once: shared');
  // the limit: the team with more snakes left; as many on both sides, shared
  assert.deepEqual(SN.teamRound(alive(1, 1, 1), [0, 1, 0], true), [[0, 2], [1]]);
  assert.deepEqual(SN.teamRound(alive(0, 1, 1, 1), [0, 1, 0, 1], true), [[1, 3], [0, 2]]);
  assert.deepEqual(SN.teamRound(alive(0, 1, 1), [0, 1, 0], true), [[0, 1, 2]]);
});

test('snake arena in teams: a team-mate\u2019s snake kills like any other', () => {
  const sides = [0, 0, 1], s = SN.newRound(3, 20, 12, {}, () => 0);
  Object.assign(s.snakes[0], { cells: [[4, 5], [3, 5], [2, 5]], dir: 1, turns: [] }); // heads right, into its mate
  Object.assign(s.snakes[1], { cells: [[5, 3], [5, 4], [5, 5], [5, 6]], dir: 0, turns: [], grow: 1 }); // heads up; its body stays in the way
  Object.assign(s.snakes[2], { cells: [[15, 8], [14, 8], [13, 8]], dir: 1, turns: [] });
  assert.deepEqual(SN.tick(s).died, [0]);
  assert.equal(SN.teamRound(s.snakes, sides), null, 'its team plays on with one snake');
  s.snakes[1].alive = false;
  assert.deepEqual(SN.teamRound(s.snakes, sides), [[2], [0, 1]]);
});

test('snake arena and light trails in teams: whole games with random swipes end by themselves, with everyone in the order', () => {
  const rnd = seeded(41), LIMIT = 900; // ticks: the TV's 90 seconds at about ten ticks a second
  for (const [trails, cols, rows, most] of [[false, 40, 22, 10], [true, 64, 35, 8]]) {
    for (const sides of splits(most)) {
      const n = sides.length;
      wholeGame(n, 3, () => {
        const s = SN.newRound(n, cols, rows, { trails, food: trails ? 0 : Math.max(3, n) }, rnd);
        for (let ticks = 0; ticks <= LIMIT; ticks++) {
          s.snakes.forEach((_, who) => { if (rnd() < 0.2) SN.steer(s, who, Math.floor(rnd() * 6) - 1); }); // some of them not a way at all
          SN.tick(s, rnd);
          const order = SN.teamRound(s.snakes, sides, ticks >= LIMIT);
          if (!order) continue;
          const left = [0, 1].map((side) => s.snakes.filter((x, who) => x.alive && sides[who] === side).length);
          if (order.length > 1) assert.ok(order[0].every((who) => sides[who] === sides[order[0][0]]) && left[sides[order[0][0]]] > left[1 - sides[order[0][0]]], 'the first group is the team with more left');
          else assert.equal(left[0], left[1]);
          return order;
        }
        return assert.fail('the round did not end at its limit');
      });
    }
  }
});

// ---------- Bomb Maze ----------

test('bomb maze in teams: with four players the two of a team start in opposite corners', () => {
  const corners = (s) => s.players.map((p) => [p.x, p.y]);
  assert.deepEqual(corners(BM.newRound(4, seeded(3))), [[0, 0], [BM.COLS - 1, BM.ROWS - 1], [BM.COLS - 1, 0], [0, BM.ROWS - 1]], 'no teams: the corners as they were');
  assert.deepEqual(BM.newRound(4, seeded(3), [0, 1, 0, 1]).cells, BM.newRound(4, seeded(3)).cells, 'the same maze either way');
  for (const sides of [[0, 0, 1, 1], [0, 1, 0, 1], [0, 1, 1, 0], [1, 0, 0, 1], [1, 0, 1, 0], [1, 1, 0, 0]]) {
    const at = corners(BM.newRound(4, seeded(3), sides));
    assert.equal(new Set(at.map(String)).size, 4, 'a corner each');
    for (const side of [0, 1]) {
      const [a, b] = at.filter((_, who) => sides[who] === side);
      assert.deepEqual([Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])], [BM.COLS - 1, BM.ROWS - 1], `${sides}: team ${side} is in opposite corners`);
    }
  }
  for (const sides of [[0, 1], [1, 0], [1, 0, 0], [0, 1, 1], [0, 0, 0, 1], [1, 0, 1, 1]]) {
    const s = BM.newRound(sides.length, seeded(3), sides);
    assert.equal(new Set(corners(s).map(String)).size, sides.length, `${sides}: a corner each`);
    for (const p of s.players) assert.equal(s.cells[p.y * BM.COLS + p.x], BM.FREE);
  }
  // eight players on the big grid: the Cream team has the corners and the Red team the edges between them
  const [W, H] = BM.BIG, isCorner = ([x, y]) => (x === 0 || x === W - 1) && (y === 0 || y === H - 1);
  for (const sides of [[0, 0, 0, 0, 1, 1, 1, 1], [0, 1, 0, 1, 0, 1, 0, 1], [1, 1, 0, 1, 0, 0, 1, 0]]) {
    const at = corners(BM.newRound(8, seeded(3), sides));
    assert.equal(new Set(at.map(String)).size, 8, 'a start each');
    at.forEach((spot, who) => assert.equal(isCorner(spot), sides[who] === 0, `${sides}: player ${who} at ${spot}`));
  }
});

test('bomb maze in teams: a blast takes out a team-mate too, and the team that is left takes the round', () => {
  const sides = [0, 0, 1], s = BM.newRound(3, () => 0.99, sides); // no crates at all
  Object.assign(s.players[1], { x: 1, y: 0, px: 1, py: 0 }); // beside its team-mate in the corner
  assert.equal(BM.teamRound(s.players, sides), null);
  assert.equal(BM.drop(s, 0), true);
  const died = [];
  for (let k = 0; k < 150; k++) died.push(...BM.step(s, DT).died);
  assert.deepEqual(died, [0, 1]);
  assert.deepEqual(BM.teamRound(s.players, sides), [[2], [0, 1]]);
  // the limit: the team with more players standing; as many on both sides, shared
  const t = BM.newRound(4, () => 0.99, [0, 1, 1, 0]);
  assert.deepEqual(BM.teamRound(t.players, [0, 1, 1, 0], true), [[0, 1, 2, 3]]);
  t.players[0].alive = false;
  assert.deepEqual(BM.teamRound(t.players, [0, 1, 1, 0], true), [[1, 2], [0, 3]]);
});

test('bomb maze in teams: whole games with random swipes and bombs end by themselves, with everyone in the order', () => {
  const rnd = seeded(52);
  for (const sides of [...splits(4), ...splits(8), [0, 0, 1, 1, 1]]) {
    const n = sides.length, LIMIT = n > 4 ? 150 : 120; // seconds, as on the TV
    wholeGame(n, 3, () => {
      const s = BM.newRound(n, rnd, sides);
      for (let step = 0; step <= LIMIT * 60; step++) {
        s.players.forEach((_, who) => {
          if (rnd() < 0.05) BM.walk(s, who, Math.floor(rnd() * 7) - 2); // some of them not a way at all
          if (rnd() < 0.02) BM.drop(s, who);
        });
        BM.step(s, DT);
        const order = BM.teamRound(s.players, sides, step >= LIMIT * 60);
        if (order) return order;
      }
      return assert.fail('the round did not end at its limit');
    });
  }
});

// ---------- Chalk Circuit ----------

test('chalk circuit in teams: a team\u2019s cup points are the average of its drivers\u2019 points, and the better team is first', () => {
  const cup = C.createCup(['a', 'b', 'c', 'd'], TRACKS, seeded());
  const set = (pts) => cup.cars.forEach((car, i) => { car.pts = pts[i]; });
  set([9, 4, 2, 1]);
  assert.deepEqual(C.teamPoints(cup, [0, 1, 0, 0]), [4, 4], 'three drivers with 12 points are level with one driver with 4');
  assert.deepEqual(C.teamRanking(cup, [0, 1, 0, 0]), [['a', 'b', 'c', 'd']]);
  assert.deepEqual(C.teamPoints(cup, [0, 0, 1, 1]), [6.5, 1.5]);
  assert.deepEqual(C.teamRanking(cup, [0, 0, 1, 1]), [['a', 'b'], ['c', 'd']]);
  assert.deepEqual(C.teamRanking(cup, [1, 0, 0, 0]), [['a'], ['b', 'c', 'd']], 'one good driver beats three with a lower average');
  set([10, 10, 5, 5]);
  assert.deepEqual(C.teamRanking(cup, [0, 1, 0, 0]), [['b'], ['a', 'c', 'd']]);
  assert.deepEqual(C.cupRanking(cup), [['a', 'b'], ['c', 'd']], 'without teams the ranking is each driver\u2019s own');
  const nine = C.createCup([...'abcdefghi'], TRACKS, seeded()); // 10 / 3 against 20 / 6: averages that do not come out even are still level
  nine.cars.forEach((car, i) => { car.pts = [3, 3, 4, 1, 2, 3, 4, 5, 5][i]; });
  assert.equal(C.teamRanking(nine, [0, 0, 0, 1, 1, 1, 1, 1, 1]).length, 1);
});

test('chalk circuit in teams: uneven teams race a whole cup and it ends with both teams ranked', () => {
  for (const sides of [[0, 1], [0, 0, 0, 1], [1, 0, 1]]) {
    const ids = sides.map((_, i) => `p${i + 1}`), cup = C.createCup(ids, TRACKS, seeded(9));
    for (let step = 0; step < 400 * 60 && cup.phase !== 'over'; step++) {
      for (const car of cup.cars) {
        Object.assign(car, C.autoSteer(cup.tracks[cup.race], car));
        if (car.item && cup.rnd() < 0.02) C.useItem(cup, car.id);
      }
      C.stepCup(cup);
      cup.events.length = 0;
    }
    assert.equal(cup.phase, 'over');
    const n = ids.length, pts = C.teamPoints(cup, sides), order = C.teamRanking(cup, sides);
    assert.equal(cup.cars.reduce((sum, car) => sum + car.pts, 0), C.RACES * (n * (n + 1)) / 2, 'the racing gives the points it always gave');
    assert.deepEqual(order.flat().sort(), [...ids].sort(), 'every driver is in the ranking once');
    if (pts[0] === pts[1]) assert.equal(order.length, 1);
    else assert.deepEqual(order[0], ids.filter((_, i) => sides[i] === (pts[0] > pts[1] ? 0 : 1)));
  }
});
