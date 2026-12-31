// The machines of version 9: Crew Ships, Castle Siege and Tied Together. Run: node --test test/v9-f.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as CS from '../games/crew-ships/rules.js';
import * as SG from '../games/castle-siege/rules.js';
import * as TT from '../games/tied-together/rules.js';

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

// The splits a team game must take: one against one, the most players, and uneven teams.
const splits = (most) => [[0, 1], Array.from({ length: most }, (_, who) => who % 2), [0, 0, 0, 1], [1, 0], Array.from({ length: most }, (_, who) => (who ? 0 : 1))];

// ---------- Crew Ships ----------

// Two ships side by side on an empty sea: Cream sails east, and Red is on its right (y grows downward).
function broadside(sides) {
  const s = CS.newRound(sides, 1, seeded(3));
  s.rocks = [];
  Object.assign(s.ships[0], { x: 5, y: 3, a: 0 });
  Object.assign(s.ships[1], { x: 5, y: 6, a: Math.PI });
  return s;
}
const sail = (s, seconds) => { for (let k = 0; k < seconds * 60; k++) CS.step(s, DT); };

test('crew ships: the jobs fit the size of the crew and go round every round', () => {
  assert.deepEqual(CS.jobsOf(1), ['solo']);
  assert.deepEqual(CS.jobsOf(2), ['helm', 'guns']);
  assert.deepEqual(CS.jobsOf(3), ['helm', 'left', 'right']);
  assert.deepEqual(CS.jobsOf(4), ['helm', 'left', 'right', 'carp']);
  assert.deepEqual(CS.jobsOf(6), ['helm', 'left', 'right', 'carp', 'bow', 'carp']);
  assert.deepEqual(CS.jobsOf(8).slice(6), ['left', 'right'], 'after six, more gunners');
  const sides = [0, 1, 0, 1, 0, 1, 1];
  const jobs = (round) => CS.newRound(sides, round, seeded(round)).crew.map((c) => c.job);
  assert.deepEqual(jobs(1), ['helm', 'helm', 'left', 'left', 'right', 'right', 'carp']);
  assert.deepEqual(jobs(2), ['left', 'left', 'right', 'right', 'helm', 'carp', 'helm'], 'everyone has the next job');
  for (let round = 1; round <= 3; round++) {
    const s = CS.newRound(sides, round, seeded(round + 7));
    for (const side of [0, 1]) assert.equal(s.crew.filter((c) => c.side === side && (c.job === 'helm' || c.job === 'solo')).length, 1, 'one helm a ship');
    assert.equal(s.rocks.length, 4);
    for (const rock of s.rocks) assert.ok(s.rocks.some((o) => Math.abs(o.x - (CS.W - rock.x)) < 1e-9 && Math.abs(o.y - (CS.H - rock.y)) < 1e-9), 'every rock has a twin: the sea is the same for both');
  }
});

test('crew ships: the inputs refuse what is not theirs', () => {
  const s = broadside([0, 0, 0, 0, 1]); // Cream: helm, left, right, carpenter. Red: one player alone
  assert.equal(CS.helm(s, 1, 1, 0), false, 'a gunner has no wheel');
  assert.equal(CS.helm(s, 0, NaN, 0), false);
  assert.equal(CS.helm(s, 0, '1', 0), false);
  assert.equal(CS.helm(s, 9, 1, 0), false);
  assert.equal(CS.helm(s, 0, 3, 4), true);
  assert.ok(Math.abs(Math.hypot(s.ships[0].sx, s.ships[0].sy) - 1) < 1e-9, 'a push past full tilt is full tilt');
  assert.equal(CS.helm(s, 4, 0, -1), true, 'one player alone steers too');
  assert.equal(CS.press(s, 0, 0), false, 'the helm has no button');
  for (const bad of [1, 2, -1, '0', null, undefined, 0.5]) assert.equal(CS.press(s, 1, bad), false, `button ${bad}`);
  assert.equal(CS.press(s, 9, 0), false);
  assert.equal(CS.press(s, 3, 0), false, 'a whole hull needs no carpenter');
  assert.deepEqual(CS.press(s, 1, 0), { gun: 0, wait: 2.5 });
  assert.equal(CS.press(s, 1, 0), false, 'the gun is not loaded yet');
  s.ships[0].hull = 0;
  assert.equal(CS.press(s, 2, 0), false, 'a sunk ship does not fire');
});

test('crew ships: a broadside is three balls of 12, a rock takes 8, and the carpenter mends 2 a plank', () => {
  let s = broadside([0, 1]);
  assert.deepEqual(CS.loaded(s, 0), [true, true, null]);
  assert.equal(CS.press(s, 0, 0).gun, 1, 'one player alone: Fire shoots at the side the other ship is on');
  assert.equal(s.balls.length, 3);
  assert.ok(s.balls.every((b) => b.vy > 0 && Math.abs(b.vx) < 1e-9), 'straight out of the right side');
  assert.deepEqual(CS.loaded(s, 0), [true, false, null]);
  sail(s, 1);
  assert.equal(s.ships[1].hull, CS.HULL - 36, 'all three hit');
  assert.equal(s.ships[0].hull, CS.HULL);
  assert.equal(CS.press(s, 0, 0), false, 'loading takes 2.5 seconds');
  sail(s, 1.6);
  assert.ok(CS.press(s, 0, 0));

  s = broadside([0, 1]); // a miss falls in the sea
  s.ships[1].y = 8;
  s.ships[1].x = 12;
  CS.press(s, 1, 0); // Red sails west with Cream on its right: nothing there at x = 12
  let splashes = 0;
  for (let k = 0; k < 90; k++) splashes += CS.step(s, DT).splash.length;
  assert.equal(splashes, 3);
  assert.equal(s.balls.length, 0);
  assert.equal(s.ships[0].hull, CS.HULL);

  s = broadside([0, 0, 0, 0, 1]); // the gunner on the left cannot reach a ship on the right; the right gunner can
  assert.equal(CS.press(s, 1, 0).gun, 0);
  assert.ok(s.balls.every((b) => b.vy < 0), 'the left guns fire away from it');
  assert.equal(CS.press(s, 2, 0).gun, 1);
  sail(s, 1);
  assert.equal(s.ships[1].hull, CS.HULL - 36);
  assert.equal(s.balls.length, 0);
  s.ships[0].hull = 50;
  assert.deepEqual(CS.press(s, 3, 0), { mend: 2 });
  assert.equal(s.ships[0].hull, 52);
  for (let k = 0; k < CS.PLANKS - 1; k++) assert.ok(CS.press(s, 3, 0));
  assert.equal(CS.press(s, 3, 0), false, 'no plank left');
  assert.equal(s.ships[0].hull, 50 + 2 * CS.PLANKS);
  sail(s, 2.1);
  assert.ok(CS.press(s, 3, 0), 'a new plank every 2 seconds');
  assert.equal(CS.press(s, 3, 0), false);

  s = broadside([0, 1]); // a rock dead ahead
  s.rocks = [{ x: 7.5, y: 3.2, r: 0.6 }];
  let rocks = 0;
  for (let k = 0; k < 150 && !rocks; k++) rocks = CS.step(s, DT).rock.length;
  assert.equal(rocks, 1);
  assert.equal(s.ships[0].hull, CS.HULL - 8);
  assert.ok(CS.partsOf(s.ships[0]).every((p) => Math.hypot(p.x - 7.5, p.y - 3.2) >= 0.6 + CS.BEAM - 1e-9), 'the ship is pushed off the rock');
  sail(s, 0.5);
  assert.equal(s.ships[0].hull, CS.HULL - 8, 'one knock, not one every step');
});

test('crew ships: the helm turns the ship and sets its speed, and the ship stays on the sea', () => {
  const s = broadside([0, 1]);
  const { x } = s.ships[0];
  sail(s, 1);
  const slow = s.ships[0].x - x;
  assert.ok(slow > 0.8 && slow < 1.2, 'it always sails');
  CS.helm(s, 0, 1, 0);
  sail(s, 3);
  assert.ok(s.ships[0].v > 2.3, 'full tilt is full sail');
  CS.helm(s, 0, 0, 1);
  sail(s, 0.5);
  assert.ok(s.ships[0].a > 0.5 && s.ships[0].a < 1, 'it turns toward the stick, not at once');
  sail(s, 2);
  assert.ok(Math.abs(s.ships[0].a - Math.PI / 2) < 1e-9, 'and stops where the stick points');
  sail(s, 20);
  for (const ship of s.ships) assert.ok(ship.x >= 1 && ship.x <= CS.W - 1 && ship.y >= 1 && ship.y <= CS.H - 1, 'the edge of the sea holds the ship');
});

test('crew ships: a smaller crew loads faster, and gunners who share a side take turns', () => {
  let s = broadside([0, 0, 0, 1]);
  assert.ok(Math.abs(CS.press(s, 3, 0).wait - 2.5 / 1.2) < 1e-9, 'one against three');
  assert.equal(CS.press(s, 2, 0).wait, 2.5);
  s = broadside([0, 0, 0, 0, 0, 0, 0, 1]); // seven: two gunners on the left
  assert.deepEqual(s.ships[0].share, [2, 1, 1]);
  assert.equal(CS.press(s, 1, 0).wait, 5, 'two gunners on one side: each loads half as fast');
  assert.deepEqual(CS.loaded(s, 0), [true, true, true], 'the other gunner on the left is still loaded');
  assert.equal(CS.press(s, 6, 0).wait, 5);
  assert.deepEqual(CS.loaded(s, 0), [false, true, true]);
  assert.equal(CS.press(s, 4, 0).gun, 2);
  assert.equal(s.balls.length, 7, 'two broadsides, and the bow gun fires one ball');
});

test('crew ships: a sunk ship ends the round; at the end of the time more hull wins', () => {
  const s = broadside([0, 1, 0]);
  assert.equal(CS.order(s, 75), null);
  s.ships[1].hull = 12;
  CS.press(s, 2, 1);
  sail(s, 1);
  assert.equal(s.ships[1].hull, 0);
  assert.deepEqual(CS.order(s, 75), [[0, 2], [1]]);
  const t = broadside([0, 1, 0]);
  t.t = 75;
  assert.deepEqual(CS.order(t, 75), [[0, 1, 2]], 'the same hull: shared');
  t.ships[0].hull = 40;
  assert.deepEqual(CS.order(t, 75), [[1], [0, 2]]);
});

test('crew ships: whole games with random inputs end by themselves', () => {
  for (const [limit, rounds] of [[75, 3], [8, 1]]) {
    for (const sides of splits(12)) {
      const rnd = seeded(sides.length * 31 + limit), n = sides.length;
      wholeGame(n, rounds, (k) => {
        const s = CS.newRound(sides, k, rnd);
        for (let step = 0; step <= limit * 60 + 1; step++) {
          const who = Math.floor(rnd() * n);
          if (rnd() < 0.2) CS.helm(s, who, rnd() * 2 - 1, rnd() * 2 - 1);
          if (rnd() < 0.3) CS.press(s, who, Math.floor(rnd() * 2));
          CS.step(s, DT);
          for (const ship of s.ships) assert.ok(Number.isFinite(ship.x + ship.y + ship.a) && ship.hull >= 0 && ship.hull <= CS.HULL);
          const order = CS.order(s, limit);
          if (order) return order;
        }
        assert.fail('the round did not end');
      });
    }
  }
});

// ---------- Castle Siege ----------

// Hold the Charge button for so many seconds, let go, and play on until the stone is down. Returns what it did.
function shoot(s, who, seconds) {
  SG.hold(s, who, true);
  for (let k = 0; k <= Math.round(seconds * 60); k++) SG.step(s, DT); // the first step starts the charge
  assert.equal(SG.hold(s, who, false), 'fire');
  const seen = { knock: [], flag: [], thud: false };
  for (let k = 0; k < 600 && s.stones.length; k++) {
    const e = SG.step(s, DT);
    seen.knock.push(...e.knock);
    seen.flag.push(...e.flag);
    seen.thud ||= e.thud;
  }
  assert.equal(s.stones.length, 0, 'every stone comes down');
  return seen;
}
const HOLDS = Array.from({ length: 24 }, (_, k) => (k + 1) * 0.05); // from a touch to a full charge

test('castle siege: the inputs refuse bad values', () => {
  const s = SG.newRound([0, 1]);
  for (const bad of [-0.1, 1.1, NaN, Infinity, '0.5', null, undefined, [0.5]]) assert.equal(SG.aim(s, 0, bad), false, `aim ${bad}`);
  assert.equal(SG.aim(s, 9, 0.5), false);
  const before = s.cats[0].angle;
  assert.equal(SG.aim(s, 0, 0), true);
  assert.ok(s.cats[0].angle > before, 'the top of the slider is the steepest aim');
  assert.equal(SG.aim(s, 0, 1), true);
  assert.ok(s.cats[0].angle < before && s.cats[0].angle > 0);
  for (const bad of [1, 0, 'true', null, undefined]) assert.equal(SG.hold(s, 0, bad), false, `hold ${bad}`);
  assert.equal(SG.hold(s, 9, true), false);
  assert.equal(SG.hold(s, 0, true), true);
  assert.equal(SG.hold(s, 0, false), true, 'let go before the charge began: no shot');
  assert.equal(s.stones.length, 0);
});

test('castle siege: the charge swings up and down while the button is held, and a catapult takes 2 seconds to load', () => {
  const s = SG.newRound([0, 1]), near = (a, b) => assert.ok(Math.abs(a - b) < 0.02, `${a} is not ${b}`);
  const wait = (seconds) => { for (let k = 0; k < Math.round(seconds * 60); k++) SG.step(s, DT); };
  assert.equal(SG.chargeOf(s, 0), null);
  SG.hold(s, 0, true);
  SG.step(s, DT);
  near(SG.chargeOf(s, 0), 0);
  wait(SG.SWING / 2); near(SG.chargeOf(s, 0), 0.5);
  wait(SG.SWING / 2); near(SG.chargeOf(s, 0), 1);
  wait(SG.SWING / 2); near(SG.chargeOf(s, 0), 0.5);
  wait(SG.SWING / 2); near(SG.chargeOf(s, 0), 0);
  wait(SG.SWING / 4);
  assert.equal(SG.hold(s, 0, false), 'fire');
  assert.equal(s.stones.length, 1);
  assert.ok(s.stones[0].vx > 0 && s.stones[0].vy > 0, 'Cream throws to the right');
  assert.equal(SG.chargeOf(s, 0), null);
  SG.hold(s, 0, true); // held at once: it charges as soon as it is loaded
  wait(1.9);
  assert.equal(SG.chargeOf(s, 0), null, 'still loading');
  wait(0.2);
  assert.notEqual(SG.chargeOf(s, 0), null);
  SG.rest(s, 0);
  assert.equal(SG.chargeOf(s, 0), null, 'a phone that dropped out fires nothing');
  assert.equal(SG.hold(s, 0, false), true);
  assert.equal(s.stones.length <= 1, true);
  SG.hold(s, 1, true); SG.step(s, DT); wait(0.5);
  SG.hold(s, 1, false);
  assert.ok(s.stones.at(-1).vx < 0, 'Red throws to the left');
});

test('castle siege: a stone knocks out one brick and the bricks above drop; a weak shot falls short', () => {
  const hits = [];
  for (const y of [0.3, 0.5, 0.8]) {
    for (const seconds of HOLDS) {
      const s = SG.newRound([0, 1]);
      SG.aim(s, 0, y);
      const seen = shoot(s, 0, seconds);
      assert.equal(seen.flag.length, 0, 'the flag is safe behind a whole wall');
      assert.equal(SG.bricks(s, 0), SG.COLS * SG.ROWS, 'never its own wall');
      if (!seen.knock.length) { assert.ok(seen.thud); assert.equal(SG.bricks(s, 1), 18); continue; }
      assert.deepEqual(seen.knock, [{ side: 1, by: 0 }]);
      assert.equal(SG.bricks(s, 1), 17);
      assert.deepEqual([...s.walls[1]].sort(), [5, 6, 6], 'one column is one brick lower');
      hits.push(seconds);
    }
  }
  assert.ok(hits.length >= 6, `the wall is a fair target: ${hits.length} of ${HOLDS.length * 3} shots hit it`);
  assert.ok(!hits.includes(0.05), 'a touch of the button is not enough');
});

test('castle siege: a whole wall keeps every stone from the flag, wherever the catapult stands', () => {
  const sides = [0, 0, 0, 0, 0, 0, 0, 1];
  let hits = 0;
  for (let who = 0; who < 7; who++) {
    for (let y = 0; y <= 1; y += 0.125) {
      for (let ticks = 2; ticks <= 72; ticks += 2) {
        const s = SG.newRound(sides);
        SG.aim(s, who, y);
        const seen = shoot(s, who, ticks / 60);
        assert.equal(seen.flag.length, 0, `catapult ${who}, aim ${y}, held ${ticks} steps`);
        hits += seen.knock.length;
      }
    }
  }
  assert.ok(hits > 500, 'and the wall is easy to hit');
});

test('castle siege: a hit on the flag wins the round at once; else the wall with more bricks wins when the time is up', () => {
  let won = 0;
  for (const seconds of HOLDS) {
    const s = SG.newRound([0, 1, 1]);
    s.walls[0] = [0, 0, 0]; // Cream's wall is gone: Red has a clear shot
    assert.equal(SG.order(s, 90), null);
    const seen = shoot(s, 1, seconds);
    if (!seen.flag.length) { assert.equal(SG.order(s, 90), null); continue; }
    won++;
    assert.deepEqual(seen.flag, [{ side: 0, by: 1 }]);
    assert.deepEqual(SG.order(s, 90), [[1, 2], [0]]);
  }
  assert.ok(won >= 2, 'an open flag can be hit');
  const s = SG.newRound([0, 1, 1]);
  s.t = 90;
  assert.deepEqual(SG.order(s, 90), [[0, 1, 2]], 'the same bricks: shared');
  s.walls[1][2] = 3;
  assert.deepEqual(SG.order(s, 90), [[0], [1, 2]]);
  s.down = [true, true];
  assert.deepEqual(SG.order(s, 90), [[0, 1, 2]], 'both flags in the same moment: shared');
});

test('castle siege: every catapult stands on its own half, and a smaller team loads faster', () => {
  for (const sides of splits(8)) {
    const s = SG.newRound(sides);
    s.cats.forEach((c, who) => {
      assert.equal(c.side, sides[who]);
      assert.ok(c.side ? c.x > SG.W / 2 && c.x < SG.W - 3 : c.x < SG.W / 2 && c.x > 3, `catapult at ${c.x}`);
      assert.ok(s.cats.every((o, k) => k === who || Math.abs(o.x - c.x) > 0.55), 'room for every piece');
    });
  }
  assert.deepEqual(SG.newRound([0, 0, 0, 1]).cats.map((c) => +c.load.toFixed(3)), [2, 2, 2, 0.667]);
  assert.equal(SG.newRound([0, 0, 0, 0, 0, 0, 0, 1]).cats[7].load, 0.5);
});

test('castle siege: whole games with random inputs end by themselves', () => {
  for (const [limit, rounds] of [[90, 3], [8, 1]]) {
    for (const sides of splits(8)) {
      const rnd = seeded(sides.length * 17 + limit), n = sides.length;
      wholeGame(n, rounds, () => {
        const s = SG.newRound(sides);
        for (let step = 0; step <= limit * 60 + 1; step++) {
          const who = Math.floor(rnd() * n);
          if (rnd() < 0.2) SG.aim(s, who, rnd());
          if (rnd() < 0.1) SG.hold(s, who, rnd() < 0.5);
          SG.step(s, DT);
          assert.ok(s.walls.flat().every((bricks) => bricks >= 0 && bricks <= SG.ROWS));
          const order = SG.order(s, limit);
          if (order) return order;
        }
        assert.fail('the round did not end');
      });
    }
  }
});

// ---------- Tied Together ----------

// Put the discs where a test wants them, at rest: [x, y] for each player.
function tied(spots, hold = TT.HOLD, shrink = TT.SHRINK) {
  const s = TT.newRound(spots.length, hold, shrink, seeded(5));
  spots.forEach(([x, y], who) => Object.assign(s.discs[who], { x, y, vx: 0, vy: 0 }));
  return s;
}
const run = (s, seconds, each) => { for (let k = 0; k < Math.round(seconds * 60); k++) { TT.step(s, DT); each?.(); } };
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('tied together: the pairs start side by side on the island, and the stick refuses bad values', () => {
  for (const n of [4, 6, 8]) {
    const s = TT.newRound(n, TT.HOLD, TT.SHRINK, seeded(n));
    for (let who = 0; who < n; who += 2) assert.ok(Math.abs(far(s.discs[who], s.discs[who + 1]) - TT.SLACK) < 1e-9, 'a pair starts with a slack rope');
    for (const a of s.discs) {
      assert.ok(Math.hypot(a.x, a.y) < 0.7);
      assert.ok(s.discs.every((b) => a === b || far(a, b) > TT.BODY * 2), 'nobody starts on top of another');
    }
    assert.deepEqual(s.discs.map((_, who) => TT.mateOf(s, who)), Array.from({ length: n }, (_, who) => who ^ 1));
  }
  const s = TT.newRound(4);
  for (const bad of [[NaN, 0], ['1', 0], [0, undefined], [null, null], [Infinity, 0]]) assert.equal(TT.drive(s, 0, ...bad), false, `stick ${bad}`);
  assert.equal(TT.drive(s, 4, 1, 0), false);
  assert.equal(TT.drive(s, -1, 1, 0), false);
  assert.equal(TT.drive(s, 1, 3, 4), true);
  assert.ok(Math.abs(Math.hypot(s.discs[1].sx, s.discs[1].sy) - 1) < 1e-9, 'a push past full tilt is full tilt');
  assert.equal(TT.mateOf(TT.newRound(5), 4), -1, 'an odd player has no rope');
});

test('tied together: a long rope pulls its two discs together, and a slack one pulls at nothing', () => {
  let s = tied([[-0.4, 0], [0.4, 0], [0, 0.6], [0.25, 0.6]]);
  run(s, 0.3);
  assert.ok(s.discs[0].vx > 0.2 && s.discs[1].vx < -0.2, 'both are pulled toward the other');
  assert.ok(Math.abs(s.discs[0].vx + s.discs[1].vx) < 1e-9, 'as hard as each other');
  run(s, 3);
  assert.ok(far(s.discs[0], s.discs[1]) < TT.SLACK + 0.05, 'until the rope is slack');
  assert.equal(far(s.discs[2], s.discs[3]), 0.25, 'a slack rope moves nothing');
  s = tied([[-0.5, 0], [0.5, 0], [0, 0.6], [0.25, 0.6]]);
  TT.drive(s, 0, -1, 0);
  TT.drive(s, 1, 1, 0); // both pull away as hard as they can: the rope still holds them
  let most = 0;
  run(s, 5, () => { most = Math.max(most, far(s.discs[0], s.discs[1])); });
  assert.ok(most < 1.3, `the rope stretches to ${most.toFixed(2)}, not across the island`);
  assert.ok(s.discs[0].alive && s.discs[1].alive);
});

test('tied together: a rope sweeps another disc along, and never lets it through', () => {
  const s = tied([[-0.3, 0.2], [0.3, 0.2], [0, 0], [0, -0.28]]); // the third disc stands in the way of the first pair's rope; its own rope is slack
  TT.drive(s, 0, 0, -1);
  TT.drive(s, 1, 0, -1);
  const [a, b, c] = s.discs;
  let bumped = false;
  for (let k = 0; k < 45; k++) {
    bumped = TT.step(s, DT).bumped || bumped;
    assert.ok(c.y < Math.min(a.y, b.y) - TT.BODY, 'the disc stays in front of the rope');
  }
  assert.ok(bumped);
  assert.ok(c.y < -0.15 && c.vy < -0.3, 'and is carried along with it');
  assert.ok(Math.abs(c.x) < 0.01, `straight ahead: it was hit in the middle of the rope (x is ${c.x})`);
});

test('tied together: a disc that leaves the island is out and its rope is gone; the last pair on the island wins', () => {
  const s = tied([[0.95, 0], [-0.3, 0], [0, 0.5], [0, -0.5], [-0.6, 0.5], [-0.6, -0.5]]);
  s.discs[0].vx = 3;
  s.discs[0].sx = 1;
  const fell = [];
  for (let k = 0; k < 12; k++) fell.push(...TT.step(s, DT).fell);
  assert.deepEqual(fell, [0]);
  assert.ok(!s.discs[0].alive && s.discs[0].outAt > 0);
  assert.ok(s.discs[1].vx > 0, 'the rope pulled the other one after it');
  s.discs[1].vx = 0;
  const { x } = s.discs[1];
  run(s, 1);
  assert.equal(s.discs[1].x, x, 'no rope pulls the one who is left');
  assert.equal(TT.order(s), null, 'three pairs still have a disc on the island');
  s.discs[2].x = 2; s.discs[3].x = 2; // one whole pair goes in the same step
  TT.step(s, DT);
  assert.equal(TT.order(s), null);
  s.discs[1].y = 2; // the last of the first pair
  TT.step(s, DT);
  assert.deepEqual(TT.order(s), [[4, 5], [0, 1], [2, 3]], 'by the moment the last disc of a pair left; both share the place');
  const t = tied([[0, 2], [0, 0], [2, 0], [0, 0.5]]);
  TT.step(t, DT);
  assert.equal(TT.order(t), null, 'one disc of each pair is enough to stay in');
  t.discs[1].x = 2; t.discs[3].x = 2;
  TT.step(t, DT);
  assert.deepEqual(TT.order(t), [[0, 1, 2, 3]], 'the last two pairs went in the same step: shared');
});

test('tied together: the island shrinks after a while, and then nobody can stay', () => {
  const s = tied([[0, 0.2], [0, -0.2], [0.3, 0], [-0.3, 0]], 2, 3);
  run(s, 1.9);
  assert.equal(s.radius, 1);
  run(s, 1.6);
  assert.ok(Math.abs(s.radius - 0.5) < 0.02);
  assert.ok(s.discs.every((d) => d.alive));
  run(s, 1.6);
  assert.equal(s.radius, 0);
  assert.ok(s.discs.every((d) => !d.alive));
  assert.equal(TT.order(s).flat().length, 4);
});

test('tied together: whole games with random inputs end by themselves', () => {
  for (const [hold, shrink, rounds] of [[TT.HOLD, TT.SHRINK, 3], [0, 6, 1]]) {
    for (const n of [4, 6, 8, 5]) {
      const rnd = seeded(n * 13 + hold);
      wholeGame(n, rounds, () => {
        const s = TT.newRound(n, hold, shrink, rnd);
        for (let step = 0; step <= (hold + shrink) * 60 + 1; step++) {
          if (rnd() < 0.3) TT.drive(s, Math.floor(rnd() * n), rnd() * 2 - 1, rnd() * 2 - 1);
          TT.step(s, DT);
          assert.ok(s.discs.every((d) => Number.isFinite(d.x + d.y + d.vx + d.vy)));
          const order = TT.order(s);
          if (order) {
            for (let who = 0; who + 1 < n; who += 2) assert.equal(order.findIndex((g) => g.includes(who)), order.findIndex((g) => g.includes(who + 1)), 'a pair shares its place');
            return order;
          }
        }
        assert.fail('the round did not end');
      });
    }
  }
});
