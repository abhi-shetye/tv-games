// Team play in five games that were on the shelf already: Tank Battle, Tap Sprint (a relay), Tug of War and
// Air Hockey. Bumper Arena has no rules.js: its team rules are in its tv.js and are played on the test table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as TK from '../games/tank-battle/rules.js';
import * as RL from '../games/tap-sprint/rules.js';
import * as TW from '../games/tug-of-war/rules.js';
import * as AH from '../games/air-hockey/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const TWO = [0, 1], UNEVEN = [0, 0, 0, 1]; // one against one; three against one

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
// A team's order: the players of one side, then the players of the other.
function oneSideFirst(order, sides) {
  assert.equal(order.length, 2);
  for (const group of order) assert.equal(new Set(group.map((who) => sides[who])).size, 1, 'a group is one team');
}

// ---------- Tank Battle in teams ----------

// Three tanks in an empty hall: 0 and 1 are a team, 2 is the other.
function hall() {
  const s = TK.newRound(3, 9, 5, seeded(3), [0, 0, 1]);
  s.maze.rects.length = 4; // only the four outer walls
  return s;
}
function until(s, steps) {
  let died = [];
  for (let k = 0; k < steps && !died.length; k++) died = TK.step(s, DT).died;
  return died;
}

test('tank battle in teams: a shot passes through its own side and takes out the other', () => {
  const s = hall(), [a, mate, foe] = s.tanks;
  Object.assign(a, { x: 1, y: 0.5, a: 0 }); Object.assign(mate, { x: 3, y: 0.5 }); Object.assign(foe, { x: 7, y: 0.5 });
  assert.equal(TK.teamRound(s.tanks, s.sides), null, 'both teams have a tank: the round goes on');
  assert.equal(TK.fire(s, 0), true);
  assert.deepEqual(until(s, 300), [2], 'through the team-mate in its way, into the other team');
  assert.ok(a.alive && mate.alive && !foe.alive);
  assert.deepEqual(TK.teamRound(s.tanks, s.sides), [[0, 1], [2]], 'one team is left: it takes the round');

  const back = hall(); // straight down: the shot bounces off the bottom wall and comes back through its own tank
  Object.assign(back.tanks[0], { x: 4.5, y: 2.5, a: Math.PI / 2 }); Object.assign(back.tanks[1], { x: 4.5, y: 1.5 }); Object.assign(back.tanks[2], { x: 8, y: 0.5 });
  TK.fire(back, 0);
  assert.deepEqual(until(back, 400), [], 'your own shot cannot take you or your team-mate out');
  assert.equal(back.shots.length, 0, 'it flew its whole life');

  const fire = TK.newRound(3, 9, 5, seeded(3), [0, 0, 1], true); // the host turned friendly fire on
  fire.maze.rects.length = 4;
  Object.assign(fire.tanks[0], { x: 1, y: 0.5, a: 0 }); Object.assign(fire.tanks[1], { x: 3, y: 0.5 }); Object.assign(fire.tanks[2], { x: 7, y: 0.5 });
  TK.fire(fire, 0);
  assert.deepEqual(until(fire, 300), [1], 'with friendly fire the team-mate in the way is hit');

  const foes = hall(); // the red tank fires back down the same line: the nearer cream tank is hit
  Object.assign(foes.tanks[0], { x: 1, y: 0.5 }); Object.assign(foes.tanks[1], { x: 3, y: 0.5 }); Object.assign(foes.tanks[2], { x: 7, y: 0.5, a: Math.PI });
  TK.fire(foes, 2);
  assert.deepEqual(until(foes, 300), [1]);
  assert.equal(TK.teamRound(foes.tanks, foes.sides), null, 'the cream team still has a tank');
  assert.deepEqual(TK.teamRound(foes.tanks, foes.sides, true), [[0, 1, 2]], 'time is up with a tank each: they share the round');
  assert.deepEqual(TK.teamRound(hall().tanks, [0, 0, 1], true), [[0, 1], [2]], 'time is up: the team with more tanks');
  assert.deepEqual(TK.teamRound(hall().tanks, [1, 0, 1], true), [[0, 2], [1]]);
  assert.equal(TK.newRound(2, 9, 5, seeded(1)).sides, null, 'without sides it is everyone for themselves');
});

test('tank battle in teams: whole games of random driving and firing end, one team in front or sharing', () => {
  const LIMIT = 75; // as in games/tank-battle/tv.js
  for (const sides of [TWO, [0, 1, 0, 1, 0, 1, 0, 1], UNEVEN]) {
    const n = sides.length;
    wholeGame(n, 3, (k) => {
      const rnd = seeded(k * 7 + n), s = TK.newRound(n, 9, 5, rnd, sides);
      let order = null;
      for (let step = 0; !order; step++) {
        if (step % 12 === 0) for (let who = 0; who < n; who++) { TK.drive(s, who, rnd() * 2 - 1, rnd() * 2 - 1); if (rnd() < 0.5) TK.fire(s, who); }
        TK.step(s, DT);
        order = TK.teamRound(s.tanks, sides, s.t >= LIMIT);
        assert.ok(step <= LIMIT * 60 + 1, 'the limit ends the round');
      }
      if (order.length > 1) {
        oneSideFirst(order, sides);
        const left = [0, 1].map((side) => s.tanks.filter((tank, who) => tank.alive && sides[who] === side).length);
        assert.ok(left[sides[order[0][0]]] > left[sides[order[1][0]]], 'the team with more tanks left is first');
      }
      return order;
    });
  }
});

// ---------- Tap Sprint in teams: the relay ----------

test('tap sprint relay: both teams run as many legs as the bigger team, and a smaller team runs again', () => {
  const s = RL.newRelay([0, 1, 0, 0]); // cream: 0, 2 and 3; red: 1 alone
  assert.equal(s.legs, 3);
  assert.deepEqual(s.plan, [[0, 2, 3], [1, 1, 1]]);
  assert.deepEqual(RL.newRelay([0, 0, 1, 1, 1]).plan, [[0, 1, 0], [2, 3, 4]], 'two against three: the first runner runs again');
  assert.deepEqual(RL.newRelay(TWO).plan, [[0], [1]]);
  const jobs = () => [0, 1, 2, 3].map((who) => RL.jobOf(s, who)), places = () => [0, 1, 2, 3].map((who) => RL.placeOf(s, who));
  assert.deepEqual(jobs(), ['run', 'run', 'next', 'wait']);
  assert.deepEqual(places(), [0, 0, 1 / 3, 2 / 3], 'everyone stands where their leg starts');

  assert.equal(RL.advance(s, 0, 0.4), false);
  assert.equal(RL.runnerOf(s, 0), 0);
  assert.equal(RL.placeOf(s, 0), 0.4 / 3);
  assert.equal(RL.advance(s, 0, 0.9), true, 'the leg is run');
  assert.equal(s.far[0], 1, 'the runner stops where the leg ends: the next one starts from there');
  assert.equal(RL.runnerOf(s, 0), 2);
  assert.deepEqual(jobs(), ['done', 'run', 'run', 'next']);
  assert.deepEqual(places(), [1 / 3, 0, 1 / 3, 2 / 3], 'the one who has run stays where the leg ended');
  for (const by of [0, -1, NaN, undefined]) assert.equal(RL.advance(s, 0, by), false, String(by));
  assert.equal(s.far[0], 1);

  assert.equal(RL.advance(s, 1, 1), true); // the red runner alone: three legs, one after another
  assert.equal(RL.runnerOf(s, 1), 1);
  assert.equal(RL.jobOf(s, 1), 'run');
  assert.equal(RL.home(s), false);
  assert.deepEqual(RL.order(s), [[0, 1, 2, 3]], 'level: they share');
  RL.advance(s, 1, 0.5);
  assert.deepEqual(RL.order(s), [[1], [0, 2, 3]], 'the time is up: the team that is further');
  RL.advance(s, 1, 1); RL.advance(s, 1, 1);
  assert.ok(RL.home(s) && s.far[1] === 3);
  assert.equal(RL.runnerOf(s, 1), undefined);
  assert.equal(RL.jobOf(s, 1), 'done');
  assert.equal(RL.placeOf(s, 1), 1, 'at the finish');
  assert.equal(RL.advance(s, 1, 1), false, 'a team that is home runs no further');
  assert.deepEqual(RL.order(s), [[1], [0, 2, 3]]);
});

test('tap sprint relay: whole games at random speeds end with a team home, and everyone ran', () => {
  for (const sides of [TWO, [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], UNEVEN, [1, 1, 0, 1, 1]]) {
    const n = sides.length;
    wholeGame(n, 3, (k) => {
      const rnd = seeded(k * 5 + n), s = RL.newRelay(sides), ran = new Set();
      for (let step = 0; !RL.home(s); step++) {
        assert.ok(step < 100000, 'the relay ends');
        for (const side of [0, 1]) {
          const who = RL.runnerOf(s, side);
          assert.equal(sides[who], side, 'a team-mate runs');
          ran.add(who);
          const jobs = sides.map((_, p) => RL.jobOf(s, p));
          assert.equal(jobs.filter((job, p) => sides[p] === side && job === 'run').length, 1, 'one runner a team');
          assert.ok(jobs.filter((job, p) => sides[p] === side && job === 'next').length <= 1);
          if (RL.advance(s, side, rnd() * 0.05) && RL.runnerOf(s, side) != null) assert.equal(RL.placeOf(s, RL.runnerOf(s, side)), s.far[side] / s.legs, 'the next runner starts where the leg ended');
        }
        for (let p = 0; p < n; p++) assert.ok(RL.placeOf(s, p) >= 0 && RL.placeOf(s, p) <= 1);
      }
      assert.equal(ran.size, n, 'everyone ran a leg');
      const order = RL.order(s);
      if (order.length > 1) { oneSideFirst(order, sides); assert.equal(s.far[sides[order[0][0]]], s.legs, 'the team that is home is first'); }
      return order;
    });
  }
});

// ---------- Tug of War: the sides the players chose ----------

// Everyone in `who` taps hands in turn every 10 steps; returns the side that won, or -1 after `seconds`.
function pullFor(s, seconds, who, away) {
  for (let k = 0; k < seconds * 60; k++) {
    if (k % 10 === 0) for (const w of who) TW.tap(s, w, (k / 10) % 2, s.t * 1000);
    const side = TW.step(s, DT, away);
    if (side >= 0) return side;
  }
  return -1;
}

test('tug of war: the sides are the ones the players chose, and three against one is level when all pull the same', () => {
  const s = TW.newRound(UNEVEN); // cream: 0, 1 and 2; red: 3
  assert.deepEqual(TW.order(s), [[0, 1, 2, 3]], 'dead centre: they share');
  assert.equal(pullFor(s, 10, [0, 1, 2, 3]), -1);
  assert.ok(Math.abs(s.x) < 1e-9, 'a team pulls with the average of its players'); // a third is not exact in a float
  assert.ok(Math.abs(TW.teamPull(s, 0) - TW.teamPull(s, 1)) < 1e-9);

  const red = TW.newRound(UNEVEN);
  assert.equal(pullFor(red, 40, [0, 3]), 1, 'one of three pulls against one of one: the one alone is stronger');
  assert.equal(red.x, red.line, 'the Red team pulls right');
  assert.deepEqual(TW.order(red), [[3], [0, 1, 2]]);

  const cream = TW.newRound([1, 1, 0, 1, 1]); // not in seat order: player 2 alone is the Cream team
  assert.equal(pullFor(cream, 40, [2]), 0);
  assert.equal(cream.x, -cream.line, 'the Cream team pulls left');
  assert.deepEqual(TW.order(cream), [[2], [0, 1, 3, 4]]);
  const gone = TW.newRound([1, 1, 0, 1, 1]), away = (who) => who === 0 || who === 1; // two of the four are away: the other two are not punished for it
  assert.equal(pullFor(gone, 10, [2, 3, 4], away), -1);
  assert.ok(Math.abs(gone.x) < 1e-9);
});

test('tug of war: whole games of random tapping with uneven teams end with every player in the order once', () => {
  for (const [sides, line, limit, rounds] of [[UNEVEN, 1, 40, 3], [[1, 0, 0, 1, 1, 1, 0], 1, 40, 3], [[1, ...Array(15).fill(0)], 1, 40, 3], [UNEVEN, 0.5, 8, 1]]) {
    const n = sides.length;
    wholeGame(n, rounds, (k) => {
      const rnd = seeded(k * 13 + n), s = TW.newRound(sides, line), keen = sides.map(() => 0.05 + rnd() * 0.15);
      let side = -1;
      while (side < 0 && s.t < limit) {
        for (let who = 0; who < n; who++) {
          const last = s.hands[who].last; // mostly the other hand, now and then the same one
          if (rnd() < keen[who]) assert.ok(TW.tap(s, who, last < 0 || rnd() < 0.15 ? Math.floor(rnd() * 2) : 1 - last, s.t * 1000));
        }
        side = TW.step(s, DT);
        assert.ok(Math.abs(s.x) <= line);
      }
      const order = TW.order(s);
      assert.ok(s.t <= limit + DT);
      if (s.x !== 0) { oneSideFirst(order, sides); assert.equal(sides[order[0][0]], s.x < 0 ? 0 : 1, 'the side the flag is on is first'); }
      return order;
    });
  }
});

// ---------- Air Hockey: the sides the players chose ----------

test('air hockey: a mallet is on the side its player chose, and a side stands in a row down its own half', () => {
  const rows = (sides) => AH.newGame(sides).mallets.map((m) => [m.side, m.x, m.y]);
  assert.deepEqual(rows(TWO), [[0, 0.25, 0.5], [1, 1.75, 0.5]]);
  assert.deepEqual(rows([1, 0]), [[1, 1.75, 0.5], [0, 0.25, 0.5]], 'the first player may be on the right');
  assert.deepEqual(rows([0, 1, 0, 1]), [[0, 0.25, 0.3], [1, 1.75, 0.3], [0, 0.25, 0.7], [1, 1.75, 0.7]], 'two against two, as it always was');
  assert.deepEqual(rows([1, 0, 0, 0]), [[1, 1.75, 0.5], [0, 0.25, 0.3], [0, 0.25, 0.5], [0, 0.25, 0.7]], 'three against one');
  const s = AH.newGame([1, 0, 0, 0]);
  for (const [x, y] of [[0, 0], [1, 1], [0.5, 0.5], [-3, 9]]) {
    s.mallets.forEach((_, who) => assert.equal(AH.aim(s, who, x, y), true));
    for (const m of s.mallets) assert.ok(m.side ? m.tx > 1 && m.tx < 2 : m.tx > 0 && m.tx < 1, 'a mallet stays in its own half');
  }
});

test('air hockey: wild games with any split keep the puck on the table, and a goal counts for the other side', () => {
  for (const sides of [TWO, [1, 0], [0, 0, 1, 1], [1, 0, 0, 0], [0, 1, 1, 1]]) {
    const rnd = seeded(sides.length * 3 + sides[0]), g = AH.newGame(sides);
    let goals = 0;
    for (let k = 0; k < 7200; k++) {
      if (k % 10 === 0) g.mallets.forEach((m, who) => AH.aim(g, who, rnd(), rnd()));
      const before = [...g.score], out = AH.step(g, DT), p = g.puck;
      if (out.goal != null) { goals++; assert.equal(g.score[out.goal], before[out.goal] + 1); assert.equal(g.score[1 - out.goal], before[1 - out.goal]); }
      assert.ok(Math.hypot(p.vx, p.vy) <= AH.MAX_SPEED + 1e-9 && p.y >= 0 && p.y <= 1 && p.x > -0.2 && p.x < 2.2, `step ${k}`);
    }
    assert.equal(g.score[0] + g.score[1], goals);
  }
});
