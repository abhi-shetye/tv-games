// The rules of batch B of version 9, the carry and tag games for two teams: Flag Dash, Chor Police and Brick Relay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as FD from '../games/flag-dash/rules.js';
import * as CP from '../games/chor-police/rules.js';
import * as BR from '../games/brick-relay/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const run = (G, s, seconds, ...more) => { let last; for (let k = 0; k < Math.round(seconds / DT); k++) last = G.step(s, DT, ...more); return last; };
const put = (b, x, y) => Object.assign(b, { x, y, vx: 0, vy: 0, sx: 0, sy: 0 });
const TEAMS = [[0, 1], [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], [0, 0, 0, 1], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]]; // two, the most, and uneven

// A whole match as random phones play it: sticks that jump about and Dash pressed at any time. It must end by
// itself within `limit` seconds, with every player in the final order once and still on the field.
function randomMatch(G, s, rnd, limit, ...more) {
  const n = s.men.length;
  for (let k = 0; !G.over(s); k++) {
    assert.ok(k * DT <= limit, 'the match ends by itself');
    if (k % 12 === 0) for (let who = 0; who < n; who++) if (rnd() < 0.8) G.stick(s, who, rnd() * 2 - 1, rnd() * 2 - 1);
    for (let who = 0; who < n; who++) if (rnd() < 0.03) G.dash(s, who);
    G.step(s, DT, ...more);
  }
  everyone(G.order(s), n);
  for (const b of s.men) assert.ok(b.x >= 0 && b.x <= FD.W && b.y >= 0 && b.y <= FD.H, 'everyone is still on the field');
  return s;
}

// Steer runner `who` straight at (x, y) and step until done(); false when it took longer than `seconds`.
function walkTo(G, s, who, x, y, done, seconds = 12) {
  for (let k = 0; k < seconds / DT; k++) {
    const b = s.men[who];
    G.stick(s, who, x - b.x, y - b.y);
    G.step(s, DT);
    if (done()) return true;
  }
  return false;
}

// ---------- Flag Dash ----------

test('flag dash: the teams line up in their own halves, clear of the walls, and the smaller team is a little quicker', () => {
  for (const sides of TEAMS) {
    const s = FD.newMatch(sides);
    assert.ok(s.men.every((b, who) => b.side === sides[who] && (b.side ? b.x > FD.W / 2 : b.x < FD.W / 2) && !FD.exposed(b)));
    assert.ok(s.men.every((b) => FD.WALLS.every((wall) => !FD.near(b, wall, 0))), 'nobody starts in a wall');
    assert.ok(s.men.every((a, i) => s.men.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1e-9)), 'nobody starts on top of another');
  }
  assert.deepEqual(FD.newMatch([0, 0, 0, 1]).men.map((b) => b.edge), [1, 1, 1, 1.2]);
  assert.ok(FD.sizeOf(2) / 1.34 >= 0.3 && FD.sizeOf(12) / 1.34 >= 0.29, 'a piece inside its band is 3 percent of the screen height');
});

test('flag dash: the stick and the Dash button refuse bad values', () => {
  const s = FD.newMatch([0, 1]);
  assert.equal(FD.stick(s, 0, 'a', 0), false);
  assert.equal(FD.stick(s, 0, NaN, 0), false);
  assert.equal(FD.stick(s, 0, 0), false);
  assert.equal(FD.stick(s, 5, 1, 0), false, 'no such player');
  assert.equal(FD.stick(s, 0, 30, 40), true);
  assert.ok(Math.abs(Math.hypot(s.men[0].sx, s.men[0].sy) - 1) < 1e-9, 'a push past full tilt is full tilt');
  assert.equal(FD.dash(s, 5), false);
  assert.equal(FD.dash(s, 0), true);
  assert.equal(FD.dash(s, 0), false, 'the next dash has a wait');
  run(FD, s, FD.DASH_WAIT + 0.05);
  assert.equal(FD.dash(s, 0), true);
});

test('flag dash: a dash is a burst the way you face, and walls and the edge stop a runner', () => {
  const s = FD.newMatch([0, 1]), [a] = s.men;
  put(a, 2, 1);
  FD.stick(s, 0, 1, 0);
  run(FD, s, 0.5);
  const walked = a.x - 2;
  put(a, 2, 1);
  FD.stick(s, 0, 1, 0);
  run(FD, s, 2); // past the wait of no dash at all
  put(a, 2, 1);
  FD.stick(s, 0, 1, 0);
  FD.dash(s, 0);
  run(FD, s, 0.5);
  assert.ok(a.x - 2 > walked + 1, 'a dash goes at least a unit further in half a second');
  run(FD, s, FD.DASH_WAIT);
  put(a, 4, 2.3); // straight at the upper wall block of the left half
  FD.stick(s, 0, 1, 0);
  assert.equal(FD.dash(s, 0), true);
  run(FD, s, 1);
  assert.ok(a.x <= 4.9 - a.r + 1e-6, 'the wall stops a dash');
  FD.stick(s, 0, -1, -1);
  run(FD, s, 3);
  assert.ok(a.x >= a.r - 1e-9 && a.y >= a.r - 1e-9, 'the edge of the field stops a runner');
});

test('flag dash: touch the other flag to take it, bring it to your base to score', () => {
  const s = FD.newMatch([0, 1]), [a, b] = s.men;
  put(b, 12, 1); // the guard is far away
  const [fx, fy] = FD.baseOf(1), [hx, hy] = FD.baseOf(0);
  put(a, fx - 1.2, fy);
  assert.ok(walkTo(FD, s, 0, fx, fy, () => s.carrier[1] === 0, 2), 'a touch takes the flag');
  assert.equal(s.carrier[0], -1, 'their own flag stays where it is');
  FD.letGo(s, 1);
  assert.equal(s.carrier[1], 0, 'letting go is only for the one who carries');
  FD.letGo(s, 0);
  assert.equal(s.carrier[1], -1, 'a carrier whose phone dropped out lets the flag go home');
  s.carrier[1] = 0;
  put(a, hx + 2, hy);
  let e;
  for (let k = 0; k < 120 && !(e?.scored.length); k++) { FD.stick(s, 0, -1, 0); e = FD.step(s, DT); }
  assert.deepEqual(e.scored, [0]);
  assert.deepEqual(s.score, [1, 0]);
  assert.equal(a.caps, 1);
  assert.equal(s.carrier[1], -1, 'the flag is back in its base');
  assert.equal(FD.over(s), false);
  s.score = [3, 0];
  assert.equal(FD.over(s), true, 'three captures win');
  assert.deepEqual(FD.order(s), [[0], [1]]);
});

test('flag dash: in the other half a touch sends you home, and the flag you carried goes back', () => {
  const s = FD.newMatch([0, 1]), [a, b] = s.men;
  s.carrier[1] = 0; // Cream has Red's flag, and meets Red in Red's half
  put(a, 11, 2);
  put(b, 11.5, 2);
  let e = FD.step(s, DT);
  assert.deepEqual(e.tagged, [[0, 1]]);
  assert.equal(s.carrier[1], -1, 'the flag goes home at once');
  assert.equal(b.tags, 1);
  assert.ok(a.held > 0 && Math.hypot(a.x - FD.baseOf(0)[0], a.y - FD.baseOf(0)[1]) < FD.BASE, 'the tagged runner stands in their own base');
  assert.equal(FD.dash(s, 0), false, 'and cannot dash there');
  FD.stick(s, 0, 1, 0);
  const x = a.x;
  run(FD, s, 1.9);
  assert.equal(a.x, x, 'they stand for two seconds');
  run(FD, s, 0.5);
  assert.ok(a.x > x, 'then they run again');

  put(a, 5, 2); // in Cream's own half the same touch tags the Red runner
  put(b, 5.5, 2);
  FD.stick(s, 0, 0, 0);
  e = FD.step(s, DT);
  assert.deepEqual(e.tagged, [[1, 0]]);

  run(FD, s, 2.5);
  const [fx, fy] = FD.baseOf(1);
  put(a, fx + 0.6, fy); // inside the other team's base circle an attacker is safe
  put(b, fx + 1.4, fy);
  e = FD.step(s, DT);
  assert.deepEqual(e.tagged, []);
  put(a, 8.3, 8); // on the halfway line, each in the other's half: both go home
  put(b, 7.7, 8);
  e = FD.step(s, DT);
  assert.equal(e.tagged.length, 2);
});

test('flag dash: after the time the team with more captures wins, and level is a draw', () => {
  const s = FD.newMatch([0, 1, 1], 3, 2);
  run(FD, s, 1.9);
  assert.equal(FD.over(s), false);
  run(FD, s, 0.2);
  assert.equal(FD.over(s), true);
  assert.deepEqual(FD.order(s), [[0, 1, 2]], 'level: everyone shares');
  s.score = [0, 1];
  assert.deepEqual(FD.order(s), [[1, 2], [0]]);
});

test('flag dash: a runner who goes straight for the flag scores against a team that stands still', () => {
  const s = FD.newMatch([0, 1, 0, 1]);
  put(s.men[1], 15, 8.4); // the other team stands in a corner, out of the way: a guard's touch would send the runner home
  put(s.men[3], 13.5, 8.4);
  for (let k = 0; k < 60 / DT && !FD.over(s); k++) {
    const a = s.men[0], [x, y] = FD.baseOf(s.carrier[1] === 0 ? 0 : 1);
    // round the blocks by the top of the field: straight across at y = 0.7, then down to the base
    const [tx, ty] = Math.abs(a.x - x) > 2.5 ? [x, 0.7] : [x, y];
    FD.stick(s, 0, tx - a.x, ty - a.y);
    FD.step(s, DT);
  }
  assert.deepEqual(s.score, [3, 0], 'three captures inside a minute');
  assert.ok(s.t < 60);
});

test('flag dash: whole matches with random phones end by themselves, and the quick match within 10 seconds', () => {
  const rnd = seeded(7);
  for (const sides of TEAMS) {
    randomMatch(FD, FD.newMatch(sides), rnd, FD.TIME + 1);
    assert.ok(randomMatch(FD, FD.newMatch(sides, 1, 8), rnd, 8.1).t <= 8.1);
  }
});

// ---------- Chor Police ----------

const CREWS = [[0, 1, 0, 1], [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], [0, 0, 0, 1], [1, 0, 1, 1, 1]]; // four, the most, and uneven

test('chor police: the Cream team robs first from its hideout, and the police stand in front of the bank\'s yard', () => {
  for (const sides of CREWS) {
    const s = CP.newMatch(sides);
    assert.equal(s.part, 0);
    s.men.forEach((b, who) => {
      assert.equal(CP.isRobber(s, who), sides[who] === 0);
      assert.equal(CP.inHide(s, b), sides[who] === 0, 'the robbers start inside the hideout, the police outside it');
      assert.ok(!FD.near(b, CP.bankOf(s), 0) && !FD.near(b, CP.JAIL, 0), 'nobody starts in a block');
      assert.ok(sides[who] === 0 || !FD.near(b, CP.yardOf(s), 0), 'the police start outside the yard');
    });
  }
});

test('chor police: the stick and the Dash button refuse bad values', () => {
  const s = CP.newMatch([0, 1, 0, 1]);
  assert.equal(CP.stick(s, 0, 'a', 0), false);
  assert.equal(CP.stick(s, 0, Infinity, 0), false);
  assert.equal(CP.stick(s, 9, 1, 0), false, 'no such player');
  assert.equal(CP.stick(s, 0, 1, 0), true);
  assert.equal(CP.dash(s, 9), false);
  assert.equal(CP.dash(s, 0), true);
  assert.equal(CP.dash(s, 0), false, 'the next dash has a wait');
  s.men[2].jailed = true;
  assert.equal(CP.dash(s, 2), false, 'no dash in jail');
});

test('chor police: a robber takes one bag at a time from the bank, is slower with it, and scores in the hideout', () => {
  const s = CP.newMatch([0, 1, 0, 1]), a = s.men[0], [bx0, by0, , by1] = CP.bankOf(s), y = (by0 + by1) / 2;
  put(s.men[1], 15.4, 0.6); // the police stand in the corners
  put(s.men[3], 15.4, 8.4);
  put(a, 9.5, 0.9);
  CP.stick(s, 0, -1, 0);
  run(CP, s, 1);
  const free = 9.5 - a.x;
  put(a, bx0 - 1.2, y);
  assert.ok(walkTo(CP, s, 0, bx0, y, () => a.bag, 2), 'a touch of the bank gives a bag');
  assert.ok(a.x <= bx0 - a.r + 1e-6, 'the bank is solid');
  run(CP, s, 0.5);
  assert.equal(a.bag, true, 'still one bag');
  put(a, 9.5, 0.9);
  CP.stick(s, 0, -1, 0);
  run(CP, s, 1);
  assert.ok(Math.abs((9.5 - a.x) / free - 0.85) < 0.02, 'a carrier is 15 percent slower');
  const cop = s.men[1];
  put(cop, 9.5, 8.1);
  CP.stick(s, 1, -1, 0);
  CP.stick(s, 0, 0, 0);
  run(CP, s, 1);
  assert.ok(Math.abs((9.5 - cop.x) / free - CP.POLICE) < 0.02 && CP.POLICE < 1 && CP.POLICE > 0.85, 'the police are slower than a robber with free hands and quicker than one with a bag');
  CP.stick(s, 1, 0, 0);
  put(cop, 15.4, 0.6);
  CP.stick(s, 0, -1, 0);
  let e;
  for (let k = 0; k < 600 && !(e?.home.length); k++) e = CP.step(s, DT);
  assert.deepEqual(e.home, [0]);
  assert.ok(CP.inHide(s, a));
  assert.deepEqual(s.loot, [1, 0]);
  assert.equal(a.bags, 1);
  assert.equal(a.bag, false);
});

test('chor police: a police touch sends a robber to jail and the bag back; a free robber at the jail lets everyone out', () => {
  const s = CP.newMatch([0, 1, 0, 1]), [a, cop, mate] = s.men;
  a.bag = true;
  put(a, 11, 1);
  put(cop, 11.6, 1);
  let e = CP.step(s, DT);
  assert.deepEqual(e.caught, [[0, 1]]);
  assert.ok(a.jailed && !a.bag && FD.near(a, CP.JAIL, 0), 'the robber is in the jail, without the bag');
  assert.equal(cop.catches, 1);
  assert.deepEqual(s.loot, [0, 0]);
  CP.stick(s, 0, 1, 0);
  const x = a.x;
  run(CP, s, 0.5);
  assert.equal(a.x, x, 'nobody walks out of jail');
  put(cop, 15, 8);
  put(mate, CP.JAIL[0] - 1.2, 4.5);
  assert.ok(walkTo(CP, s, 2, 8, 4.5, () => !a.jailed, 2), 'a touch of the jail lets them out');
  assert.ok(CP.inHide(s, a), 'and they are back in the hideout');
  assert.ok(mate.x <= CP.JAIL[0] - mate.r + 1e-6, 'the jail is solid');

  put(mate, 1, 4.5); // in the hideout a robber is safe, and the police cannot get in
  put(cop, 3, 4.5);
  CP.stick(s, 2, 0, 0);
  CP.stick(s, 1, -1, 0);
  e = run(CP, s, 1.5);
  assert.equal(mate.jailed, false);
  assert.ok(cop.x >= CP.HIDE + cop.r - 1e-9, 'the police stop at the edge of the hideout');

  const [yx, yy, , yy1] = CP.yardOf(s); // the same in the yard round the bank
  put(mate, yx + 0.3, (yy + yy1) / 2);
  put(cop, yx - 2, (yy + yy1) / 2);
  CP.stick(s, 1, 1, 0);
  run(CP, s, 1.5);
  assert.equal(mate.jailed, false, 'a robber in the yard is safe');
  assert.ok(cop.x <= yx - cop.r + 1e-9, 'the police stop at the edge of the yard');
  put(mate, yx - 0.1, cop.y + 0.95); // out over the edge, right beside the police
  CP.step(s, DT);
  assert.equal(mate.jailed, true, 'and a robber who steps out of it beside a police is caught');
});

test('chor police: every robber in jail ends the half, the teams swap, and the second half ends the match', () => {
  const s = CP.newMatch([0, 1, 0, 1], 75, 3), [a, cop, mate, cop2] = s.men;
  put(a, 11, 1); put(cop, 11.6, 1);
  put(mate, 11, 8); put(cop2, 11.6, 8);
  const e = CP.step(s, DT);
  assert.equal(e.caught.length, 2);
  assert.equal(e.half, true, 'both robbers caught: the half is over');
  assert.equal(s.part, 1);
  assert.ok(s.wait > 0 && s.left === 75);
  s.men.forEach((b, who) => {
    assert.ok(!b.jailed && !b.bag);
    assert.equal(CP.isRobber(s, who), who % 2 === 1, 'now the Red team robs');
    assert.equal(CP.inHide(s, b), who % 2 === 1, 'from the hideout at its own end');
  });
  assert.equal(CP.bankOf(s)[2], CP.W - 12.6, 'the bank is at the other end');
  assert.equal(CP.yardOf(s)[0], 0, 'with its yard');
  assert.equal(CP.dash(s, 1), false, 'half time: nobody moves');
  CP.stick(s, 1, -1, 0);
  const x = cop.x;
  run(CP, s, 2.9);
  assert.equal(cop.x, x);
  run(CP, s, 0.3);
  assert.ok(cop.x < x, 'then the second half runs');
  assert.equal(CP.over(s), false);
  s.loot = [0, 2];
  run(CP, s, 75);
  assert.equal(CP.over(s), true, 'the second half ends by its clock');
  assert.deepEqual(CP.order(s), [[1, 3], [0, 2]], 'most loot wins');
  s.loot = [2, 2];
  assert.deepEqual(CP.order(s), [[0, 1, 2, 3]], 'level: everyone shares');
});

test('chor police: a robber who runs to the bank and back scores against police who stand still, in both halves', () => {
  const s = CP.newMatch([0, 1], 30, 1);
  for (let k = 0; k < 70 / DT && !CP.over(s); k++) {
    const who = s.part, b = s.men[who], bank = CP.bankOf(s), home = who ? CP.W - 0.8 : 0.8;
    put(s.men[1 - who], who ? 0.8 : CP.W - 0.8, 0.6); // the police stand in a corner at their own end
    // along the top of the field, round the jail: to the side of the bank that faces the hideout, and home again
    const [tx, ty] = b.bag ? [home, 1.2] : Math.abs(b.x - (who ? bank[2] : bank[0])) > 1.5 ? [who ? bank[2] + 0.8 : bank[0] - 0.8, 1.2] : [(bank[0] + bank[2]) / 2, 4.5];
    CP.stick(s, who, tx - b.x, ty - b.y);
    CP.step(s, DT);
  }
  assert.equal(CP.over(s), true);
  assert.ok(s.loot[0] >= 3 && s.loot[1] >= 3, `both teams bring bags home: ${s.loot}`);
  assert.ok(Math.abs(s.loot[0] - s.loot[1]) <= 1, 'and the two halves are the same game');
});

test('chor police: whole matches with random phones end by themselves, and the quick match within 10 seconds', () => {
  const rnd = seeded(11);
  for (const sides of CREWS) {
    randomMatch(CP, CP.newMatch(sides), rnd, CP.HALF * 2 + CP.REST + 1);
    assert.ok(randomMatch(CP, CP.newMatch(sides, 4, 1), rnd, 9.1).t <= 9.1);
  }
});

// ---------- Brick Relay ----------

test('brick relay: each team lines up in front of its own site, and nobody starts in a block', () => {
  for (const sides of TEAMS) {
    const s = BR.newMatch(sides);
    assert.ok(s.men.every((b, who) => b.side === sides[who] && (b.side ? b.x > BR.W / 2 : b.x < BR.W / 2)));
    assert.ok(s.men.every((b) => [BR.PILE, ...BR.SITES].every((block) => !FD.near(b, block, 0))));
  }
});

test('brick relay: the stick and the Dash button refuse bad values', () => {
  const s = BR.newMatch([0, 1]);
  assert.equal(BR.stick(s, 0, null, 0), false);
  assert.equal(BR.stick(s, 0, 1, NaN), false);
  assert.equal(BR.stick(s, 4, 1, 0), false, 'no such player');
  assert.equal(BR.stick(s, 1, -1, 0), true);
  assert.equal(BR.dash(s, 4), false);
  assert.equal(BR.dash(s, 1), true);
  assert.equal(BR.dash(s, 1), false, 'the next dash has a wait');
});

test('brick relay: touch the pile to take one brick, carry it 10 percent slower, touch your own site to lay it', () => {
  const s = BR.newMatch([0, 1]), [a, b] = s.men, y = 4.5;
  put(b, 15, 0.6);
  put(a, 4, 0.9);
  BR.stick(s, 0, 1, 0);
  run(BR, s, 1);
  const free = a.x - 4;
  put(a, BR.PILE[0] - 1.2, y);
  assert.ok(walkTo(BR, s, 0, 8, y, () => a.brick, 2), 'a touch of the pile gives a brick');
  assert.deepEqual(s.stock, [BR.STOCK - 1, BR.STOCK], 'from the bricks that are ready for that team');
  assert.ok(a.x <= BR.PILE[0] - a.r + 1e-6, 'the pile is solid');
  run(BR, s, 0.3);
  assert.equal(s.stock[0], BR.STOCK - 1, 'one brick at a time');
  put(a, 4, 0.9);
  BR.stick(s, 0, 1, 0);
  run(BR, s, 1);
  assert.ok(Math.abs((a.x - 4) / free - 0.9) < 0.02, 'a carrier is 10 percent slower');
  put(a, BR.SITES[1][0] - 0.6, y); // at the other team's site nothing happens
  BR.stick(s, 0, 1, 0);
  run(BR, s, 0.5);
  assert.ok(a.brick);
  assert.deepEqual(s.tower, [0, 0]);
  put(a, BR.SITES[0][2] + 1, y);
  let e;
  for (let k = 0; k < 120 && !(e?.laid.length); k++) { BR.stick(s, 0, -1, 0); e = BR.step(s, DT); }
  assert.deepEqual(e.laid, [0]);
  assert.deepEqual(s.tower, [1, 0]);
  assert.equal(a.bricks, 1);
  assert.equal(a.brick, false);
});

test('brick relay: the pile keeps two bricks ready for each team and makes a new one every few seconds', () => {
  const s = BR.newMatch([0, 1, 0]), [a, , c] = s.men, x = BR.PILE[0] - 0.55;
  put(s.men[1], 15, 0.6);
  put(a, x, 4);
  put(c, x, 5.1);
  BR.step(s, DT);
  assert.ok(a.brick && c.brick, 'two team-mates take the two bricks');
  assert.deepEqual(s.stock, [0, BR.STOCK], 'and the other team still has its own');
  a.brick = false;
  run(BR, s, BR.SUPPLY - 0.2);
  assert.equal(a.brick, false, 'no brick for this team until the pile has made one');
  run(BR, s, 0.4);
  assert.equal(a.brick, true);
  s.stock = [BR.STOCK, BR.STOCK];
  run(BR, s, BR.SUPPLY * 3);
  assert.deepEqual(s.stock, [BR.STOCK, BR.STOCK], 'never more than two for a team');
});

test('brick relay: an enemy who dashes into a carrier knocks the brick to the floor, where anyone can pick it up', () => {
  const s = BR.newMatch([0, 1, 0]), [a, foe, mate] = s.men;
  put(mate, 2.6, 8);
  a.brick = true;
  put(a, 5, 2);
  put(foe, 6.5, 2);
  BR.stick(s, 1, -1, 0); // the enemy walks into the carrier: no knock
  run(BR, s, 0.6);
  assert.ok(a.brick, 'a walk does not knock');
  put(a, 5, 2);
  put(mate, 6.2, 2); // a team-mate dashes into the carrier: no knock
  BR.stick(s, 2, -1, 0);
  BR.dash(s, 2);
  run(BR, s, 0.4);
  assert.ok(a.brick, 'a team-mate does not knock');
  put(mate, 2.6, 8);
  put(a, 5, 2);
  put(foe, 6.5, 2);
  BR.stick(s, 1, -1, 0);
  assert.equal(BR.dash(s, 1), true);
  let e;
  for (let k = 0; k < 30 && !(e?.knocked.length); k++) e = BR.step(s, DT);
  assert.deepEqual(e.knocked, [[0, 1]]);
  assert.equal(a.brick, false);
  assert.equal(foe.knocks, 1);
  assert.equal(s.loose.length, 1);
  assert.ok(s.loose[0].x < a.x, 'the brick lands on the far side of the carrier, the way the dash went');
  const brick = s.loose[0];
  put(a, 9, 8); put(foe, 12, 8); // everyone away, then the enemy comes back for it
  BR.stick(s, 1, 0, 0);
  run(BR, s, 1);
  assert.equal(s.loose.length, 1, 'it lies there until someone comes');
  put(foe, brick.x + 0.3, brick.y);
  e = BR.step(s, DT);
  assert.deepEqual(e.picked, [1], 'anyone can pick it up');
  assert.ok(foe.brick && s.loose.length === 0);
  put(foe, BR.SITES[1][0] - 0.6, 4.5);
  e = BR.step(s, DT);
  assert.deepEqual(s.tower, [0, 1], 'and lay it on their own tower');
});

test('brick relay: the first tower of 12 wins at once; after the time the taller one, and level is a draw', () => {
  const s = BR.newMatch([0, 1, 1]);
  s.tower = [11, 3];
  s.men[0].brick = true;
  put(s.men[0], BR.SITES[0][2] + 0.55, 4.5);
  BR.step(s, DT);
  assert.deepEqual(s.tower, [12, 3]);
  assert.equal(BR.over(s), true);
  assert.deepEqual(BR.order(s), [[0], [1, 2]]);
  const late = BR.newMatch([0, 1, 1], 12, 2);
  run(BR, late, 1.9);
  assert.equal(BR.over(late), false);
  run(BR, late, 0.2);
  assert.equal(BR.over(late), true);
  assert.deepEqual(BR.order(late), [[0, 1, 2]], 'level: everyone shares');
  late.tower = [2, 5];
  assert.deepEqual(BR.order(late), [[1, 2], [0]], 'the taller tower wins');
});

test('brick relay: one runner alone builds a tower of 12 at the pace of the pile', () => {
  const s = BR.newMatch([0, 1]);
  for (let k = 0; k < 90 / DT && !BR.over(s); k++) {
    const a = s.men[0];
    BR.stick(s, 0, a.brick ? -1 : 1, 4.5 - a.y);
    BR.step(s, DT);
  }
  assert.deepEqual(s.tower, [12, 0]);
  assert.ok(s.t > (12 - BR.STOCK) * BR.SUPPLY && s.t < (12 - BR.STOCK) * BR.SUPPLY + 6, `the pile sets the pace: ${s.t.toFixed(1)} s`);
});

test('brick relay: whole matches with random phones end by themselves, and the quick match within 10 seconds', () => {
  const rnd = seeded(3);
  for (const sides of TEAMS) {
    const s = randomMatch(BR, BR.newMatch(sides), rnd, BR.TIME + 1);
    assert.ok(s.tower.every((n) => n <= BR.GOAL) && s.men.reduce((sum, b) => sum + b.bricks, 0) === s.tower[0] + s.tower[1], 'every brick in a tower was laid by a player');
    assert.ok(randomMatch(BR, BR.newMatch(sides, 2, 8, 1), rnd, 8.1).t <= 8.1);
  }
});
