// Rule tests for batch D of version 9: Kabaddi, Kho Kho, Hold the Hill and Guard the King.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as KB from '../games/kabaddi/rules.js';
import * as KK from '../games/kho-kho/rules.js';
import * as HH from '../games/hold-the-hill/rules.js';
import * as GK from '../games/guard-the-king/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const split = (n, cream = Math.ceil(n / 2)) => Array.from({ length: n }, (_, who) => (who < cream ? 0 : 1)); // the first `cream` players are the Cream team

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

// Every player's stick somewhere new now and then, and the button now and then: what a room of phones sends.
function fidget(n, rnd, stick, button) {
  for (let who = 0; who < n; who++) {
    if (rnd() < 0.05) stick(who, rnd() * 2 - 1, rnd() * 2 - 1);
    if (rnd() < 0.05) button(who);
  }
}

// ---------- Kabaddi ----------

// Step until the raid ends (or the steps run out); the raider walks toward (x, y) all the while.
function raidTo(s, x, y, steps = 1200) {
  for (let k = 0; k < steps; k++) {
    const R = s.men[s.raider];
    KB.move(s, s.raider, x - R.x, y - R.y);
    const ev = KB.step(s, DT);
    if (ev.end) return ev.end;
  }
  return null;
}
// The raider walks at one defender until that defender is touched.
function touch(s, who, steps = 600) {
  for (let k = 0; k < steps && !s.men[who].touched; k++) {
    const R = s.men[s.raider];
    KB.move(s, s.raider, s.men[who].x - R.x, s.men[who].y - R.y);
    KB.step(s, DT);
  }
  return s.men[who].touched;
}

test('kabaddi: the inputs refuse bad values', () => {
  const s = KB.newGame([0, 1, 0, 1]); // player 0 raids first, for the Cream team
  assert.equal(s.raider, 0);
  assert.equal(KB.move(s, 0, 'a', 0), false);
  assert.equal(KB.move(s, 0, NaN, 0), false);
  assert.equal(KB.move(s, 9, 1, 0), false, 'nobody sits there');
  assert.equal(KB.move(s, 0, 5, 0), true);
  assert.equal(s.men[0].sx, 1, 'a push past full tilt is full tilt');
  assert.equal(KB.grab(s, 0), false, 'the raider does not grab');
  assert.equal(KB.grab(s, 2), false, 'nor does the raider\'s team-mate');
  assert.equal(KB.grab(s, 7), false);
  assert.equal(KB.grab(s, 1), true);
  assert.equal(KB.grab(s, 1), false, 'not again so soon');
  let missed = 0, again = 0;
  for (let k = 0; k < 120; k++) { // the raider is far away: the grab reaches nobody, and a wait follows it
    missed += KB.step(s, DT).missed.filter((who) => who === 1).length;
    if (!again && KB.grab(s, 1)) again = s.t;
  }
  assert.equal(missed, 1, 'a grab at the air is reported once');
  assert.ok(Math.abs(again - (KB.HOLD + KB.MISS_WAIT)) < 0.05, 'the next grab comes after the hold and the wait');
  const paused = KB.newGame([0, 1], { pause: 1 });
  raidTo(paused, 0, 4.5); // the raider never crosses: an empty raid, then the pause before the next one
  assert.ok(paused.wait > 0);
  assert.equal(KB.grab(paused, 0), false, 'nobody grabs between two raids');
});

test('kabaddi: a touch and a run home puts the defender out, for a point', () => {
  const s = KB.newGame([0, 1, 0, 1]);
  assert.ok(touch(s, 1), 'the raider reaches the defender');
  const end = raidTo(s, 0, 4.5);
  assert.equal(end.kind, 'home');
  assert.deepEqual(end.out, [1]);
  assert.deepEqual(s.score, [1, 0]);
  assert.equal(s.men[1].out, true);
  assert.equal(s.men[0].pts, 1);
  assert.equal(KB.roleOf(s, 1), 'out');
  assert.equal(s.raider, 3, 'the Red team raids next, and its player who is out is passed over');
  assert.equal(KB.grab(s, 1), false, 'a player who is out does not grab');
});

test('kabaddi: a raider who never crosses the line scores nothing, and one who stays is out', () => {
  const s = KB.newGame([0, 1, 0, 1]);
  assert.equal(raidTo(s, 0, 4.5).kind, 'empty');
  assert.deepEqual(s.score, [0, 0]);
  const red = s.raider;
  const end = raidTo(s, 2, 8); // the Red raider goes deep into the Cream half and stays there
  assert.equal(end.kind, 'caught');
  assert.deepEqual(end.out, [red]);
  assert.deepEqual(s.score, [1, 0], 'a point for the defenders');
  assert.equal(s.men[red].out, true);
});

test('kabaddi: one hold is enough against two defenders, and it takes two against three', () => {
  const few = KB.newGame([0, 1, 1]);
  assert.equal(KB.needOf(few), 1);
  assert.ok(touch(few, 1));
  KB.grab(few, 1);
  KB.step(few, DT);
  assert.equal(few.held, true);
  const before = few.men[0].x;
  for (let k = 0; k < 30; k++) { KB.move(few, 0, -1, 0); KB.grab(few, 1); KB.step(few, DT); }
  assert.ok(before - few.men[0].x < 0.4, 'a held raider can hardly move');

  const many = KB.newGame([0, 1, 1, 1]);
  assert.equal(KB.needOf(many), 2);
  assert.ok(touch(many, 2));
  KB.grab(many, 2);
  KB.step(many, DT);
  assert.equal(many.held, false, 'one defender alone does not hold the raider');
  assert.equal(KB.holds(many, 2), true);
});

test('kabaddi: a point brings a player back, and a team with nobody left gives 2 points and comes back whole', () => {
  const s = KB.newGame([0, 1, 0, 1]);
  touch(s, 1);
  raidTo(s, 0, 4.5); // Cream 1, and player 1 is out
  const end = raidTo(s, 2, 8); // the Red raider (player 3) is caught: the Red team has nobody left
  assert.equal(end.wiped, 1);
  assert.deepEqual(s.score, [4, 0], '1 for the touch, 1 for the catch and 2 for the empty team');
  assert.ok(!s.men[1].out && !s.men[3].out, 'the Red team is back whole');

  const duel = KB.newGame([0, 1]);
  touch(duel, 1);
  assert.equal(raidTo(duel, 0, 4.5).wiped, 1);
  assert.deepEqual(duel.score, [3, 0]);
  assert.equal(duel.men[1].out, false);
  touch(duel, 0); // now the Red player raids, touches and is caught
  const caught = raidTo(duel, 2, 4.5);
  assert.equal(caught.kind, 'caught');
  assert.deepEqual(duel.score, [6, 0], 'the catch, and 2 more for the empty team');
});

test('kabaddi: a whole match with random phones ends by itself, for 2, for 10 and for uneven teams', () => {
  for (const [sides, opt, limit] of [[split(2), {}, 130], [split(10), {}, 130], [split(4, 3), {}, 130], [split(7, 2), {}, 130], [split(10), { raids: 1, breath: 4, pause: 0.5 }, 10]]) {
    const rnd = seeded(sides.length * 7 + (opt.raids ?? 0)), s = KB.newGame(sides, opt);
    let raids = 0;
    while (!s.over && s.t < limit + 5) {
      fidget(sides.length, rnd, (who, x, y) => KB.move(s, who, x, y), (who) => KB.grab(s, who));
      const ev = KB.step(s, DT, (who) => who === 1); // player 1's phone is away all match
      if (ev.end) raids++;
      assert.ok(s.over || s.men.every((m) => m.out || (m.x > 1.4 && m.x < 14.6 && m.y > 1.2 && m.y < 8.8)), 'everyone in play is on the court');
    }
    assert.ok(s.over && s.t <= limit, `the match is over in ${limit} s`);
    assert.equal(raids, (opt.raids ?? KB.RAIDS) * 2, 'every raid was made');
    assert.equal(s.men.reduce((sum, m) => sum + m.raids, 0), raids);
    assert.ok(s.sides.every((side) => s.men.some((m) => m.side === side && !m.out)), 'no team is left empty');
    everyone(KB.order(s), sides.length);
  }
});

// ---------- Kho Kho ----------

// Put a man somewhere, at rest.
const put = (m, x, y) => Object.assign(m, { x, y, vx: 0, vy: 0, sx: 0, sy: 0 });
const roles = (s) => s.men.map((m) => m.role).join(' ');

test('kho kho: the inputs refuse bad values', () => {
  const s = KK.newGame([0, 0, 0, 1, 1, 1, 1]); // players 0 to 2 chase first: 0 is up, 1 and 2 sit
  assert.equal(roles(s), 'chase seat seat run run run wait');
  assert.equal(KK.move(s, 0, 'a', 0), false);
  assert.equal(KK.move(s, 0, 0, Infinity), false);
  assert.equal(KK.move(s, 12, 1, 0), false, 'nobody sits there');
  assert.equal(KK.move(s, 0, 0, -3), true);
  assert.equal(s.men[0].sy, -1, 'a push past full tilt is full tilt');
  assert.equal(KK.kho(s, 0), false, 'no seated team-mate is within reach');
  assert.equal(KK.kho(s, 1), false, 'a seated player gives no Kho');
  assert.equal(KK.kho(s, 3), false, 'nor does a runner');
  assert.equal(KK.kho(s, 9), false);
  KK.move(s, 1, 1, 0);
  const sat = s.men[1].x;
  for (let k = 0; k < 30; k++) KK.step(s, DT);
  assert.equal(s.men[1].x, sat, 'a seated player stays seated');
});

test('kho kho: a tag is a touch and a point, and when all three are tagged the next three come in', () => {
  const s = KK.newGame([0, 0, 1, 1, 1, 1]);
  put(s.men[2], s.men[0].x + 0.5, s.men[0].y);
  KK.step(s, DT);
  assert.equal(s.men[2].role, 'run', 'a runner who has just come in cannot be tagged yet');
  put(s.men[2], 10, 2);
  for (let k = 0; k < 70; k++) KK.step(s, DT);
  put(s.men[2], s.men[0].x + 0.5, s.men[0].y);
  assert.deepEqual(KK.step(s, DT).tagged, [2]);
  assert.equal(s.men[2].role, 'tagged');
  assert.deepEqual(s.score, [1, 0]);
  assert.equal(s.men[0].tags, 1);
  assert.ok(s.men[2].y < KK.COURT[1], 'a tagged runner stands outside the court');
  put(s.men[3], s.men[0].x, s.men[0].y + 0.6);
  put(s.men[4], s.men[0].x, s.men[0].y - 0.6);
  const ev = KK.step(s, DT);
  assert.deepEqual(ev.tagged, [3, 4]);
  assert.equal(ev.entered, true);
  assert.equal(roles(s), 'chase seat run run wait run', 'player 5, then 2 and 3 again');
  assert.deepEqual(s.score, [3, 0]);
});

test('kho kho: a Kho sends the seated team-mate off on the far side, with a burst, and the old chaser sits', () => {
  const s = KK.newGame([0, 0, 0, 1, 1, 1]);
  const seatX = s.men[1].x, seatY = s.men[1].y;
  put(s.men[0], seatX, seatY - 1.2); // the chaser comes at the seat from above
  assert.equal(KK.khoMate(s), 1);
  assert.equal(KK.kho(s, 0), true);
  assert.equal(roles(s).slice(0, 15), 'seat chase seat');
  assert.equal(s.chaser, 1);
  assert.deepEqual([s.men[0].x, s.men[0].y], [seatX, seatY], 'the old chaser takes the seat');
  assert.ok(s.men[1].y > seatY + 0.9 && s.men[1].x === seatX, 'the new chaser is up on the far side');
  assert.equal(s.men[0].khos, 1);
  put(s.men[1], seatX, seatY + 1.2);
  assert.equal(KK.kho(s, 1), false, 'not another Kho so soon');
  for (const who of [3, 4, 5]) put(s.men[who], 14.5, 2); // the runners are out of the way
  put(s.men[1], 3, 7.5);
  KK.move(s, 1, 1, 0);
  for (let k = 0; k < 30; k++) KK.step(s, DT);
  const burst = s.men[1].x - 3;
  for (let k = 0; k < 150; k++) KK.step(s, DT); // the burst is over, and so is the wait for the next Kho
  put(s.men[1], 3, 7.5);
  for (let k = 0; k < 30; k++) KK.step(s, DT);
  assert.ok(burst > (s.men[1].x - 3) * 1.5, 'the first half second after a Kho goes much further than a start from rest');
  put(s.men[1], seatX, seatY + 1.2);
  assert.equal(KK.kho(s, 1), true, 'and now the Kho goes back');
  assert.ok(s.men[0].y < seatY - 0.9, 'up on the other side this time');
});

test('kho kho: the chaser turns slowly and a runner turns at once', () => {
  const s = KK.newGame([0, 1]);
  put(s.men[0], 8, 3);
  put(s.men[1], 8, 7);
  for (const who of [0, 1]) { s.men[who].vx = 4; KK.move(s, who, -1, 0); }
  for (let k = 0; k < 6; k++) KK.step(s, DT);
  assert.ok(s.men[0].vx > 1, 'the chaser still slides the old way after a tenth of a second');
  assert.ok(s.men[1].vx < -2, 'the runner is off the new way');
});

test('kho kho: after the first innings the teams swap, and the match ends after the second', () => {
  const s = KK.newGame([0, 0, 1, 1], { inning: 2, pause: 1 });
  let swaps = 0;
  while (!s.over && s.t < 20) {
    const ev = KK.step(s, DT);
    if (ev.swapped) { swaps++; assert.equal(roles(s), 'run run chase seat'); assert.ok(s.wait > 0); }
  }
  assert.equal(swaps, 1);
  assert.ok(s.over && Math.abs(s.t - 5) < 0.1, 'two innings of 2 s and a second between them');
});

test('kho kho: a whole match with random phones ends by itself, for 4, for 12 and for uneven teams', () => {
  for (const [sides, opt, limit] of [[split(4), {}, 124], [split(12), {}, 124], [split(4, 3), {}, 124], [split(7, 1), {}, 124], [split(12), { inning: 4, pause: 0.5 }, 10]]) {
    const rnd = seeded(sides.length * 3 + (opt.inning ?? 0)), s = KK.newGame(sides, opt), n = sides.length;
    const [x0, y0, x1, y1] = KK.COURT;
    while (!s.over && s.t < limit + 5) {
      fidget(n, rnd, (who, x, y) => KK.move(s, who, x, y), (who) => KK.kho(s, who));
      KK.step(s, DT);
      assert.equal(s.men.filter((m) => m.role === 'chase').length, 1, 'there is always one chaser');
      const running = s.men.filter((m) => m.role === 'run');
      assert.ok(running.length >= 1 && running.length <= KK.RUNNERS, 'one to three runners are in the court');
      assert.ok([s.men[s.chaser], ...running].every((m) => m.x > x0 && m.x < x1 && m.y > y0 && m.y < y1), 'and they stay in it');
    }
    assert.ok(s.over && s.t <= limit, `the match is over in ${limit} s`);
    assert.equal(s.men.reduce((sum, m) => sum + m.tags, 0), s.score[0] + s.score[1], 'every tag is somebody\'s');
    everyone(KK.order(s), n);
  }
});

// ---------- Hold the Hill ----------

// Stand a player in the middle of a hill (or anywhere), at rest.
const stand = (s, who, k) => put(s.men[who], HH.HILLS[k].x, HH.HILLS[k].y);
const run = (s, seconds) => { for (let k = 0; k < Math.round(seconds * 60); k++) HH.step(s, DT); };

test('hold the hill: the inputs refuse bad values', () => {
  const s = HH.newGame([0, 1]);
  assert.equal(HH.move(s, 0, 'a', 0), false);
  assert.equal(HH.move(s, 0, 0, NaN), false);
  assert.equal(HH.move(s, 5, 1, 0), false, 'nobody sits there');
  assert.equal(HH.shove(s, 5), false);
  assert.equal(HH.shove(s, 0), false, 'a disc at rest with its stick at rest has no way to dash');
  assert.equal(HH.move(s, 0, 9, 0), true);
  assert.equal(s.men[0].sx, 1, 'a push past full tilt is full tilt');
  assert.equal(HH.shove(s, 0), true);
  assert.ok(s.men[0].vx > 5, 'the dash is a kick');
  assert.equal(HH.shove(s, 0), false, 'not again so soon');
  run(s, HH.DASH_WAIT + 0.1);
  assert.equal(HH.shove(s, 0), true);
});

test('hold the hill: more players in a hill own it, and an owned hill is a point a second', () => {
  const s = HH.newGame([0, 0, 1, 1]), top = HH.HILLS[1], near = (a, b) => assert.ok(Math.abs(a - b) < 0.1, `${a} is about ${b}`);
  run(s, 1);
  assert.deepEqual(s.owner, [-1, -1, -1]);
  assert.deepEqual(s.score, [0, 0]);
  stand(s, 0, 1);
  assert.deepEqual(HH.step(s, DT).took, [1]);
  assert.deepEqual(s.owner, [-1, 0, -1]);
  run(s, 5);
  near(s.score[0], 5);
  near(s.men[0].held, 5);
  put(s.men[2], top.x + 1.1, top.y); // one of the others comes in: one each, so nobody owns it
  HH.step(s, DT);
  assert.deepEqual(s.owner, [-1, -1, -1]);
  put(s.men[3], top.x - 1.1, top.y); // and a second: two against one
  stand(s, 1, 0);
  run(s, 3);
  assert.deepEqual(s.owner, [0, 1, -1]);
  near(s.score[0], 8);
  near(s.score[1], 3);
  assert.deepEqual(HH.points(s), s.score.map(Math.floor), 'the screens show whole points');
  put(s.men[1], top.x, top.y + 1.1); // two each in the top hill
  HH.step(s, DT);
  assert.deepEqual(s.owner, [-1, -1, -1]);
  HH.step(s, DT, (who) => who === 1);
  assert.deepEqual(s.owner, [-1, 1, -1], 'a player whose phone is away counts in no hill');
});

test('hold the hill: a player of the smaller team counts for more', () => {
  const s = HH.newGame([0, 0, 1]);
  assert.deepEqual(s.weight, [1, 2]);
  stand(s, 2, 0);
  put(s.men[0], HH.HILLS[0].x + 1.1, HH.HILLS[0].y);
  run(s, 2);
  assert.deepEqual(s.owner, [1, -1, -1], 'one of the smaller team against one of the bigger: the smaller team owns the hill');
  assert.ok(s.score[0] === 0 && Math.abs(s.score[1] - 4) < 0.1, 'and its points come twice as fast');
  put(s.men[1], HH.HILLS[0].x - 1.1, HH.HILLS[0].y);
  HH.step(s, DT);
  assert.deepEqual(s.owner, [-1, -1, -1], 'two of the bigger team make it level');
  assert.deepEqual(HH.newGame([0, 0, 0, 0, 0, 1]).weight, [1, 2], 'but never more than double');
});

test('hold the hill: discs bounce off each other and a dash shoves', () => {
  const s = HH.newGame([0, 1]), [a, b] = s.men;
  put(a, 6, 5); put(b, 6 + a.r + b.r + 0.2, 5);
  HH.move(s, 0, 1, 0);
  assert.equal(HH.shove(s, 0), true);
  let bumps = 0;
  for (let k = 0; k < 20; k++) bumps += HH.step(s, DT).bumps.length;
  assert.ok(bumps >= 1);
  assert.ok(b.vx > 3 && b.x > 8, 'the disc that was hit is on its way');
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1e-9, 'and the two do not overlap');
  run(s, 3);
  assert.ok(b.x < HH.FLOOR[2] && Math.abs(b.vx) < 0.1, 'the wall and the friction stop it');
});

test('hold the hill: first to the target wins, and the time limit gives it to the higher score', () => {
  const fast = HH.newGame([0, 1], { target: 5 });
  stand(fast, 1, 2);
  while (!fast.over && fast.t < 20) HH.step(fast, DT);
  assert.ok(Math.abs(fast.t - 5) < 0.1);
  assert.deepEqual(HH.order(fast), [[1], [0]]);

  const timed = HH.newGame([0, 1], { limit: 3 });
  stand(timed, 0, 0);
  while (!timed.over && timed.t < 20) HH.step(timed, DT);
  assert.ok(Math.abs(timed.t - 3) < 0.1);
  assert.deepEqual(HH.order(timed), [[0], [1]]);

  const level = HH.newGame([0, 1], { limit: 3 });
  stand(level, 0, 0); stand(level, 1, 2);
  while (!level.over && level.t < 20) HH.step(level, DT);
  assert.deepEqual(HH.order(level), [[0, 1]], 'level: the teams share the match');
});

test('hold the hill: a whole match with random phones ends by itself, for 2, for 12 and for uneven teams', () => {
  for (const [sides, opt, limit] of [[split(2), {}, 120], [split(12), {}, 120], [split(4, 3), {}, 120], [split(7, 2), {}, 120], [split(12), { target: 12, limit: 8 }, 8]]) {
    const rnd = seeded(sides.length * 5 + (opt.limit ?? 0)), s = HH.newGame(sides, opt), n = sides.length, [x0, y0, x1, y1] = HH.FLOOR;
    while (!s.over && s.t < limit + 5) {
      fidget(n, rnd, (who, x, y) => HH.move(s, who, x, y), (who) => HH.shove(s, who));
      HH.step(s, DT, (who) => who === 1);
      assert.ok(s.men.every((m) => m.x >= x0 + m.r - 1e-9 && m.x <= x1 - m.r + 1e-9 && m.y >= y0 + m.r - 1e-9 && m.y <= y1 - m.r + 1e-9), 'everyone stays inside the wall');
    }
    assert.ok(s.over && s.t <= limit + DT, `the match is over in ${limit} s`);
    everyone(HH.order(s), n);
  }
});

// ---------- Guard the King ----------

test('guard the king: the inputs refuse bad values, and a king has no dash', () => {
  const s = GK.newRound([0, 0, 1, 1]); // round 1: players 0 and 2 are the kings
  assert.deepEqual(s.kings, [0, 2]);
  assert.deepEqual([0, 1, 2, 3].map((who) => GK.roleOf(s, who)), ['king', 'guard', 'king', 'guard']);
  assert.equal(GK.move(s, 1, 'a', 0), false);
  assert.equal(GK.move(s, 1, 0, NaN), false);
  assert.equal(GK.move(s, 8, 1, 0), false, 'nobody sits there');
  assert.equal(GK.shove(s, 8), false);
  assert.equal(GK.move(s, 0, 1, 0), true);
  assert.equal(GK.shove(s, 0), false, 'a king does not dash');
  assert.equal(GK.shove(s, 1), false, 'a guard at rest with the stick at rest has no way to dash');
  assert.equal(GK.move(s, 1, 0, 7), true);
  assert.equal(s.men[1].sy, 1, 'a push past full tilt is full tilt');
  assert.equal(GK.shove(s, 1), true);
  assert.equal(GK.shove(s, 1), false, 'not again so soon');
});

test('guard the king: the players take turns as king, and a king is slow', () => {
  const sides = [0, 0, 0, 1, 1];
  assert.deepEqual([1, 2, 3, 4, 5].map((round) => GK.newRound(sides, round).kings), [[0, 3], [1, 4], [2, 3], [0, 4], [1, 3]]);
  const s = GK.newRound([0, 0, 1, 1]);
  put(s.men[0], 2, 3); put(s.men[1], 2, 7);
  GK.move(s, 0, 1, 0); GK.move(s, 1, 1, 0);
  for (let k = 0; k < 120; k++) GK.step(s, DT);
  const king = s.men[0].x - 2, guard = s.men[1].x - 2;
  assert.ok(Math.abs(king / guard - 0.6) < 0.02, `the king went ${king.toFixed(2)} while the guard went ${guard.toFixed(2)}`);
});

test('guard the king: a guard who touches the other king wins the round for the team', () => {
  const s = GK.newRound([0, 0, 1, 1]);
  put(s.men[1], s.men[0].x, s.men[0].y - 1.5); // a guard walks into their own king, and so does the other king: nothing
  GK.move(s, 1, 0, 1);
  put(s.men[2], s.men[0].x, s.men[0].y + 1.5);
  GK.move(s, 2, 0, -1);
  for (let k = 0; k < 60; k++) assert.deepEqual(GK.step(s, DT).touched, []);
  assert.equal(s.over, false);
  put(s.men[3], s.men[0].x + 3, s.men[0].y - 2); // now the Red guard comes for the Cream king
  let touched = [];
  for (let k = 0; k < 120 && !s.over; k++) {
    GK.move(s, 3, s.men[0].x - s.men[3].x, s.men[0].y - s.men[3].y);
    touched = GK.step(s, DT).touched;
  }
  assert.deepEqual(touched, [[3, 0]]);
  assert.equal(s.over, true);
  assert.deepEqual(s.winners, [1]);
  assert.deepEqual(GK.order(s), [[2, 3], [0, 1]]);
  assert.equal(GK.shove(s, 1), false, 'the round is over');
});

test('guard the king: nobody touched when the time is up, and the round is shared', () => {
  const s = GK.newRound([0, 0, 1, 1], 1, 3);
  while (!s.over && s.t < 10) GK.step(s, DT);
  assert.ok(Math.abs(s.t - 3) < 0.05);
  assert.deepEqual(s.winners, []);
  assert.deepEqual(GK.order(s), [[0, 1, 2, 3]]);
});

test('guard the king: the only player of a team is king and guard at once', () => {
  const s = GK.newRound([0, 0, 0, 1], 2);
  assert.deepEqual(s.kings, [1, 3]);
  assert.equal(GK.roleOf(s, 3), 'both');
  assert.ok(s.men[3].power > 1, 'as quick as a guard, and a little quicker for being alone');
  GK.move(s, 3, -1, 0);
  assert.equal(GK.shove(s, 3), true, 'with the dash');
  put(s.men[3], s.men[1].x + 1.2, s.men[1].y);
  GK.move(s, 3, -1, 0);
  for (let k = 0; k < 60 && !s.over; k++) GK.step(s, DT);
  assert.deepEqual(GK.order(s), [[3], [0, 1, 2]], 'and their touch on the other king counts');
});

test('guard the king: a whole game with random phones ends by itself, for 4, for 12 and for uneven teams', () => {
  for (const [sides, rounds, limit] of [[split(4), 5, GK.LIMIT], [split(12), 5, GK.LIMIT], [split(4, 3), 5, GK.LIMIT], [split(7, 2), 5, GK.LIMIT], [split(12), 1, 8]]) {
    const rnd = seeded(sides.length * 11 + rounds), n = sides.length, [x0, y0, x1, y1] = GK.FLOOR;
    wholeGame(n, rounds, (round) => {
      const s = GK.newRound(sides, round, limit);
      assert.equal(s.men.filter((m) => m.king).length, 2, 'one king a team');
      while (!s.over && s.t < limit + 5) {
        fidget(n, rnd, (who, x, y) => GK.move(s, who, x, y), (who) => GK.shove(s, who));
        GK.step(s, DT);
        assert.ok(s.men.every((m) => m.x >= x0 + m.r - 1e-9 && m.x <= x1 - m.r + 1e-9 && m.y >= y0 + m.r - 1e-9 && m.y <= y1 - m.r + 1e-9), 'everyone stays inside the wall');
      }
      assert.ok(s.over && s.t <= limit + DT, `the round is over in ${limit} s`);
      return GK.order(s);
    });
  }
});
