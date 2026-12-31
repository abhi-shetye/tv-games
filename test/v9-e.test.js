// The rules of batch E of version 9, the crews and timing games: Boat Race, Three-Legged Race, Bucket Line and
// Dahi Handi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoints, rankBy } from '../kit/rules.js';
import * as BR from '../games/boat-race/rules.js';
import * as TL from '../games/three-legged-race/rules.js';
import * as BL from '../games/bucket-line/rules.js';
import * as DH from '../games/dahi-handi/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const DT = 1 / 60;
const everyone = (order, n) => assert.deepEqual(order.flat().sort((a, b) => a - b), Array.from({ length: n }, (_, who) => who), 'every player is in the order once');
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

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

// The teams a team game must cope with: one a side, the most players, and uneven sides both ways.
const SPLITS = [[0, 1], Array.from({ length: 16 }, (_, i) => i % 2), [0, 0, 0, 1], [1, 0, 1, 1, 1], Array.from({ length: 16 }, (_, i) => (i ? 1 : 0))];

// ---------- Boat Race ----------

// A race to its end. taps(who, beat) says whether that rower taps in this step; beat: the drum beat just now.
function race(s, taps, away) {
  for (let k = 0; ; k++) {
    assert.ok(k * DT <= s.limit + 1, 'the race ends by itself');
    const { beat, over } = BR.step(s, DT);
    if (over) return BR.order(s);
    s.sides.forEach((_, who) => { if (taps(who, beat)) BR.row(s, who, away); });
  }
}
const toBeat = (s) => { while (!BR.step(s, DT).beat); };
const wait = (s, seconds) => { for (let k = 0; k < Math.round(seconds / DT); k++) BR.step(s, DT); };

test('boat race: a tap counts for the nearest beat, once, and only a rower can tap', () => {
  const s = BR.newRound([0, 0, 1, 1]);
  for (const bad of [-1, 4, 0.5, '0', null, undefined, 'length']) assert.equal(BR.row(s, bad), false, String(bad));
  assert.equal(BR.row(s, 0), 'splash', 'long before the first beat');
  assert.equal(BR.row(s, 0), 'soon', 'the first beat has had its tap');
  toBeat(s);
  assert.equal(BR.row(s, 0), 'soon', 'the early tap was for this beat');
  assert.equal(BR.row(s, 2), 'stroke', 'on the beat, and the rest of the crew has not rowed yet');
  wait(s, 0.1);
  assert.equal(BR.row(s, 3), 'together', 'a tenth of a second late is still on the beat, and now the whole crew hit it');
  assert.ok(s.boats[1].v > s.boats[0].v * 4, 'two good strokes and the third more, against one splash of half a crew');
  wait(s, 0.2);
  assert.equal(BR.row(s, 1), 'splash', 'a third of a second after the beat');
  toBeat(s);
  wait(s, BR.WINDOW - 0.03);
  assert.equal(BR.row(s, 1), 'stroke', 'just inside the window');
  assert.deepEqual(s.rowers.map((p) => p.strokes), [0, 1, 1, 1]);
  assert.ok(BR.gapOf(0) === BR.SLOW && BR.gapOf(10) < BR.SLOW && BR.gapOf(500) === BR.FAST, 'the drum quickens, and then holds');
});

test('boat race: the speed is the average of the crew, so one rower is as strong as three', () => {
  const s = BR.newRound([0, 1, 1, 1]);
  const order = race(s, (who, beat) => beat);
  near(s.boats[0].x, s.boats[1].x);
  assert.deepEqual(order, [[0, 1, 2, 3]], 'both crews hit every beat: a dead heat');
  assert.ok(s.t > 20 && s.t < 35, `a crew that never misses is home in about half a minute (${s.t.toFixed(1)} s)`);

  // one of three never rows: that boat gets two thirds of the strokes and never the third more
  const lazy = BR.newRound([0, 1, 1, 1]);
  assert.deepEqual(race(lazy, (who, beat) => beat && who !== 3), [[0], [1, 2, 3]]);
  near(lazy.boats[1].x / lazy.boats[0].x, (2 / 3) / (1 + BR.TOGETHER), 0.02);
  // but a rower who is away is not counted in the crew
  const gone = BR.newRound([0, 1, 1, 1]);
  assert.deepEqual(race(gone, (who, beat) => beat && who !== 3, (who) => who === 3), [[0, 1, 2, 3]]);

  // taps off the beat are splashes: a quarter each
  const off = BR.newRound([0, 1]);
  let since = 0;
  assert.deepEqual(race(off, (who, beat) => { if (who === 0) since = beat ? 0 : since + 1; return who === 0 ? beat : since === 15; }), [[0], [1]]);
  near(off.boats[1].x / off.boats[0].x, BR.SPLASH / (1 + BR.TOGETHER), 0.02);
  assert.equal(off.rowers[1].strokes, 0);

  // hammering the button is no better: one tap a beat counts, and it is nearly always off the beat
  const mash = BR.newRound([0, 1]);
  let k = 0;
  race(mash, (who, beat) => (who === 0 ? beat : ++k % 6 === 0));
  assert.ok(mash.boats[1].x < mash.boats[0].x * 0.5, 'ten taps a second lose to one tap on every beat');
});

test('boat race: nobody rows and the time is up: the round is shared; a quick race is short', () => {
  const still = BR.newRound([0, 1]);
  assert.deepEqual(race(still, () => false), [[0, 1]]);
  near(still.t, BR.LIMIT, DT);
  assert.equal(BR.row(still, 0), false, 'the race is over');
  const quick = BR.newRound([0, 1], true);
  assert.deepEqual(race(quick, (who, beat) => beat && who === 1), [[1], [0]]);
  assert.ok(quick.t < BR.SHORT_LIMIT, `${quick.t}`);
});

test('boat race: whole games with random taps end by themselves, for every split of the teams', () => {
  const rnd = seeded(5);
  for (const sides of SPLITS) {
    for (const quick of [false, true]) {
      wholeGame(sides.length, quick ? 1 : 3, () => {
        const s = BR.newRound(sides, quick), often = 0.02 + rnd() * 0.1;
        const order = race(s, () => rnd() < often, (who) => who === 1 && sides.length > 4);
        assert.ok(s.t <= (quick ? 8 : 60) + DT);
        return order;
      });
    }
  }
});

// ---------- Three-Legged Race ----------

// A race to its end. taps(who, k) says whether that player taps in step k.
function legRace(s, taps, away) {
  for (let k = 0; ; k++) {
    assert.ok(k * DT <= s.limit + 1, 'the race ends by itself');
    if (TL.step(s, DT).over) return TL.order(s);
    s.at.forEach((_, who) => { if (taps(who, k)) TL.tap(s, who, away); });
  }
}
const legWait = (s, seconds) => { for (let k = 0; k < Math.round(seconds / DT); k++) TL.step(s, DT); };
// The two of a pair step in turn, one step every `every` steps of the clock; the left leg goes first.
const inTurn = (every) => (who, k) => k % every === 0 && (k / every) % 2 === TL.legOf(who);

test('three-legged race: a step counts only in turn, and a step out of turn is a stumble of half a second', () => {
  const s = TL.newRound(4);
  for (const bad of [-1, 4, 0.5, '0', null, undefined, 'length']) assert.equal(TL.tap(s, bad), false, String(bad));
  assert.deepEqual([0, 1, 2, 3].map(TL.pairOf), [0, 0, 1, 1]);
  assert.deepEqual([0, 1, 2, 3].map(TL.legOf), [0, 1, 0, 1], 'the first of a pair is its left leg');
  assert.equal(TL.tap(s, 3), 'stumble', 'the right leg may not start');
  assert.equal(TL.tap(s, 0), 'step');
  assert.equal(TL.tap(s, 0), 'soon', 'the same finger again at once is dropped');
  legWait(s, 0.2);
  assert.equal(TL.tap(s, 1), 'step');
  const speed = s.pairs[0].v;
  legWait(s, 0.2);
  assert.equal(TL.tap(s, 1), 'stumble', 'the right leg twice');
  assert.equal(s.pairs[0].v, 0, 'the pair stands');
  assert.ok(speed > 0 && s.pairs[0].x > 0.3);
  legWait(s, TL.STUMBLE - 0.1);
  assert.equal(TL.tap(s, 0), 'down', 'still stumbling: the tap does nothing');
  assert.equal(s.pairs[0].steps, 2);
  legWait(s, 0.15);
  assert.equal(TL.tap(s, 1), 'stumble', 'it is still the left leg that steps next');
  legWait(s, TL.STUMBLE + 0.05);
  assert.equal(TL.tap(s, 0), 'step');
  assert.equal(TL.tap(s, 1), 'step', 'one step may come early');
  legWait(s, 0.1);
  assert.equal(TL.tap(s, 0), 'stumble', 'three steps in a tenth of a second: nobody runs that fast');
  assert.equal(s.pairs[1].steps, 0, 'the other pair is not touched');
  assert.equal(s.pairs[1].x, 0);
});

test('three-legged race: the pair that steps in turn gets home; the others get a few seconds more', () => {
  const s = TL.newRound(6);
  // pair 0 takes four steps a second, pair 1 three, and pair 2 hammers both buttons
  const order = legRace(s, (who, k) => (who < 2 ? inTurn(15)(who, k) : who < 4 ? inTurn(20)(who, k) : k % 5 === 0));
  assert.deepEqual(order, [[0, 1], [2, 3], [4, 5]], 'both players of a pair share its place');
  const [fast, slow, mash] = s.pairs;
  assert.ok(fast.home > 15 && fast.home < 22, `four steps a second are home in about 18 s (${fast.home.toFixed(1)} s)`);
  assert.ok(fast.steps >= TL.TRACK && fast.steps < TL.TRACK + 8, `a step is one step of the track, less the glide at the line (${fast.steps})`);
  assert.equal(slow.home, 0);
  near(s.t, fast.home + TL.LATE, DT * 2);
  near(slow.x, 3 * s.t, 5); // three steps a second, all the time there was
  assert.ok(mash.x < slow.x / 2, `hammering stumbles all the way (${mash.x.toFixed(1)} of ${slow.x.toFixed(1)} steps)`);

  // pairs that are level share a place: nobody moves, and the time is up
  const still = TL.newRound(4);
  assert.deepEqual(legRace(still, () => false), [[0, 1, 2, 3]]);
  near(still.t, TL.LIMIT, DT);
  assert.equal(TL.tap(still, 0), false, 'the race is over');
});

test('three-legged race: a player whose partner is away steps for both legs, at a walk', () => {
  const s = TL.newRound(4), away = (who) => who === 1;
  assert.equal(TL.tap(s, 0, away), 'step');
  legWait(s, 0.1);
  assert.equal(TL.tap(s, 0, away), 'soon', 'not faster than a step every SOLO_GAP');
  legWait(s, TL.SOLO_GAP);
  assert.equal(TL.tap(s, 0, away), 'step', 'the same leg again, and no stumble');
  // an odd player out has no partner at all
  const odd = TL.newRound(3);
  assert.deepEqual(legRace(odd, (who, k) => who === 2 && k % 20 === 0), [[2], [0, 1]]);
  assert.ok(odd.pairs[1].home > 0);
  // a pair in turn at four steps a second still beats the lone player who taps as fast as it counts
  const both = TL.newRound(4);
  assert.deepEqual(legRace(both, (who, k) => (who < 2 ? inTurn(15)(who, k) : who === 2), (who) => who === 3), [[0, 1], [2, 3]]);
});

test('three-legged race: whole games with random taps end by themselves, with every player in the order once', () => {
  const rnd = seeded(9);
  for (const n of [4, 16, 6, 5]) {
    for (const quick of [false, true]) {
      wholeGame(n, quick ? 1 : 3, () => {
        const s = TL.newRound(n, quick), often = 0.02 + rnd() * 0.1;
        const order = legRace(s, () => rnd() < often, (who) => who === 3 && n > 4);
        assert.ok(s.t <= (quick ? 8 : 40) + DT);
        assert.ok(order.every((group) => group.every((who) => group.includes(who ^ 1) || who ^ 1 >= n)), 'partners share a place');
        return order;
      });
    }
  }
});

// ---------- Bucket Line ----------

// A round to its end. taps(who) says whether that player taps in this step. Returns the order.
function bucketRound(s, taps, away) {
  for (let k = 0; ; k++) {
    assert.ok(k * DT <= s.limit + 1, 'the round ends by itself');
    if (BL.step(s, DT, away).over) return BL.order(s);
    s.sides.forEach((_, who) => { if (taps(who)) BL.pass(s, who); });
  }
}
// Step until check() is true; returns the time, or fails after `seconds`.
function bucketsUntil(s, check, taps = () => false, seconds = 30) {
  for (let k = 0; k < seconds / DT; k++) {
    if (check()) return s.t;
    BL.step(s, DT);
    s.sides.forEach((_, who) => { if (taps(who)) BL.pass(s, who); });
  }
  assert.fail('it never came');
}

test('bucket line: a tap passes the bucket only while it is with you; too early or too late spills it', () => {
  const s = BL.newRound([0, 1]);
  for (const bad of [-1, 2, 0.5, '0', null, undefined, 'length']) assert.equal(BL.pass(s, bad), false, String(bad));
  assert.equal(BL.pass(s, 0), 'wait', 'the bucket has only just left the well: the tap does nothing');
  bucketsUntil(s, () => s.t >= BL.TRIP - 0.5);
  assert.ok(!BL.withPlayer(s, 0));
  assert.equal(BL.pass(s, 0), 'early', 'half a second before it is level');
  assert.equal(s.splashes.length, 1);
  assert.ok(s.splashes[0].f > 0.8 && s.splashes[0].who === 0 && s.splashes[0].side === 0);
  assert.equal(BL.whereOf(s, s.buckets[0][0]), 0, 'it starts again at the well');
  const back = s.t;
  // the other line never taps: its bucket spills when its time with the last player is over
  let late = [];
  while (!late.length && s.t < 10) late = BL.step(s, DT).late;
  assert.deepEqual(late, [1]);
  near(s.t, BL.TRIP + BL.WINDOW / 2, DT * 2);
  // player 0 taps while the second try is with them
  near(bucketsUntil(s, () => BL.withPlayer(s, 0)), back + BL.TRIP - BL.WINDOW / 2, DT * 2);
  assert.equal(BL.pass(s, 0), 'fill', 'the last player of the line fills the tank');
  assert.deepEqual(s.tanks, [1, 0]);
  near(s.buckets[0][0].trip, BL.TRIP * BL.QUICKEN, 1e-9);
  assert.equal(BL.pass(s, 0), 'wait', 'a second tap at once finds no bucket near');
  bucketsUntil(s, () => s.splashes.length === 0);
});

test('bucket line: every player of a line must pass the bucket on, in their own time', () => {
  const s = BL.newRound([0, 0, 0, 1]);
  bucketsUntil(s, () => BL.withPlayer(s, 0));
  near(s.t, BL.TRIP / 3 - BL.WINDOW / 2, DT * 2);
  assert.ok(!BL.withPlayer(s, 1) && !BL.withPlayer(s, 2));
  assert.equal(BL.pass(s, 1), 'wait', 'it is more than EARLY away from the second player');
  assert.equal(BL.pass(s, 0), 'pass');
  assert.equal(BL.pass(s, 0), 'wait', 'the first player has passed it on');
  bucketsUntil(s, () => BL.withPlayer(s, 1));
  assert.equal(BL.pass(s, 2), 'wait', 'with the second player it is still too far from the third to spill');
  assert.equal(BL.pass(s, 1), 'pass');
  bucketsUntil(s, () => s.t >= (BL.TRIP * 2) / 3 + 0.5);
  assert.equal(BL.pass(s, 2), 'early', 'on its way to the third player, who taps too soon');
  assert.deepEqual(s.tanks, [0, 0]);
  // from the well again, and this time everyone taps in time
  bucketsUntil(s, () => s.tanks[0] === 1, (who) => who < 3 && BL.withPlayer(s, who));
  // a player who is away passes every bucket on
  const gone = BL.newRound([0, 0, 0, 1]), away = (who) => who === 1;
  for (let k = 0; gone.tanks[0] < 1; k++) {
    assert.ok(k < 600);
    BL.step(gone, DT, away);
    for (const who of [0, 2]) if (BL.withPlayer(gone, who)) BL.pass(gone, who);
  }
  near(gone.t, BL.TRIP, BL.WINDOW);
  // a line with nobody at a phone stands still
  assert.deepEqual(gone.tanks, [1, 0]);
  const empty = BL.newRound([0, 1]);
  for (let k = 0; k < 600; k++) BL.step(empty, DT, () => true);
  assert.deepEqual([empty.tanks, empty.splashes.length, BL.whereOf(empty, empty.buckets[0][0])], [[0, 0], 0, 0]);
});

test('bucket line: a trip takes a line of any length the same time, and a long line has two half buckets', () => {
  for (const sides of [[0, 1, 1, 1], [0, 1, 1, 1, 1], Array.from({ length: 16 }, (_, i) => (i ? 1 : 0)), Array.from({ length: 16 }, (_, i) => i % 2)]) {
    const s = BL.newRound(sides), first = [0, 0];
    assert.deepEqual(s.buckets.map((list) => list.length), s.lines.map((line) => (line.length >= BL.TWO ? 2 : 1)));
    // everyone taps as soon as a bucket is with them: both lines have their first full bucket at the same moment
    while (!BL.step(s, DT).over) {
      sides.forEach((_, who) => { if (BL.withPlayer(s, who)) BL.pass(s, who); });
      [0, 1].forEach((side) => { if (!first[side] && s.tanks[side] >= 1) first[side] = s.t; });
    }
    near(first[0], first[1], DT * 2);
    near(first[0], BL.TRIP - BL.WINDOW / 2, DT * 3);
    assert.ok(s.over && s.t > 12 && s.t < 20, `a round without a spill lasts about a quarter of a minute (${s.t.toFixed(1)} s)`);
    assert.ok(Math.min(...s.tanks) >= BL.TANK - 0.5, `both lines are full, or half a bucket short (${s.tanks})`);
    assert.equal(s.splashes.length, 0);
  }
  const long = BL.newRound([0, 0, 0, 0, 0, 1]);
  assert.equal(long.buckets[0].length, 2);
  near(BL.whereOf(long, long.buckets[0][1]), 0.5, 1e-9);
  assert.deepEqual(long.buckets[0][1].got, [true, true, true, false, false], 'the bucket that starts half way has been passed on by the players behind it, and by the one it would reach in the first second');
  bucketsUntil(long, () => long.tanks[0] > 0, (who) => BL.withPlayer(long, who));
  assert.equal(long.tanks[0], 0.5, 'each of the two buckets is half a bucket');
});

test('bucket line: hammering the button spills every bucket; the time limit gives the round to the fuller tank', () => {
  const s = BL.newRound([0, 0, 1, 1]);
  let k = 0;
  const order = bucketRound(s, (who) => (who < 2 ? BL.withPlayer(s, who) : ++k % 16 === 0)); // the red line taps four times a second each
  assert.deepEqual(order, [[0, 1], [2, 3]]);
  assert.deepEqual(s.tanks, [BL.TANK, 0]);
  const level = BL.newRound([0, 1]);
  assert.deepEqual(bucketRound(level, () => false), [[0, 1]], 'nobody taps: the tanks are level and the round is shared');
  near(level.t, BL.LIMIT, DT);
  assert.equal(BL.pass(level, 0), false, 'the round is over');
  const one = BL.newRound([0, 1]);
  assert.deepEqual(bucketRound(one, (who) => who === 1 && BL.withPlayer(one, 1) && one.tanks[1] < 2), [[1], [0]], 'two buckets against none, when the time is up');
  const quick = BL.newRound([0, 1], true);
  assert.deepEqual(bucketRound(quick, (who) => who === 0 && BL.withPlayer(quick, 0)), [[0], [1]]);
  assert.ok(quick.t <= BL.SHORT_LIMIT && quick.tanks[0] === BL.SHORT_TANK, `${quick.t} ${quick.tanks}`);
});

test('bucket line: whole games with random taps end by themselves, for every split of the teams', () => {
  const rnd = seeded(13);
  for (const sides of SPLITS) {
    for (const quick of [false, true]) {
      wholeGame(sides.length, quick ? 1 : 3, () => {
        const s = BL.newRound(sides, quick), often = 0.005 + rnd() * 0.05, good = rnd();
        const order = bucketRound(s, (who) => rnd() < often || (rnd() < good && BL.withPlayer(s, who)), (who) => who === 1 && sides.length > 4);
        assert.ok(s.t <= (quick ? 8 : 40) + DT);
        return order;
      });
    }
  }
});

// ---------- Dahi Handi ----------

// A round to its end. hands(who, s) gives where that player's slider is in this step (0 to 1), or undefined to leave it.
function pyramids(s, hands, away) {
  for (let k = 0; ; k++) {
    assert.ok(k * DT <= s.limit + 1, 'the round ends by itself');
    s.sides.forEach((_, who) => { const p = hands(who, s); if (p !== undefined) DH.hold(s, who, p); });
    if (DH.step(s, DT, away).over) return DH.order(s);
  }
}
// The slider that holds a person dead upright: it cancels what they do by themselves.
const upright = (who, s) => 0.5 - DH.swayOf(s, who) / (2 * DH.REACH);

test('dahi handi: a pyramid has a place for everyone, and the slider takes only a number', () => {
  for (let m = 1; m <= 15; m++) {
    const rows = DH.rowsOf(m);
    assert.equal(rows.reduce((a, b) => a + b, 0), m, `${m}: ${rows}`);
    assert.ok(rows.every((size, k) => size >= 1 && (k === 0 || size <= rows[k - 1])) && rows.length <= 5, `no row is wider than the one under it (${rows})`);
  }
  assert.deepEqual([1, 2, 3, 4, 6, 8, 15].map(DH.rowsOf), [[1], [1, 1], [2, 1], [3, 1], [3, 2, 1], [4, 3, 1], [5, 4, 3, 2, 1]]);

  const s = DH.newRound([0, 1, 1, 1], false, () => 0.5);
  for (const bad of [-1, 4, 0.5, '0', null, undefined, 'length']) assert.equal(DH.hold(s, bad, 0.5), false, String(bad));
  for (const bad of [NaN, Infinity, '0.5', null, undefined, [0.5]]) assert.equal(DH.hold(s, 0, bad), false, String(bad));
  assert.equal(s.people[0].hand, 0);
  assert.ok(DH.hold(s, 0, 7) && s.people[0].hand === DH.REACH, 'past the end of the slider is its end');
  assert.ok(DH.hold(s, 0, -7) && s.people[0].hand === -DH.REACH);
  assert.ok(DH.hold(s, 0, 0.5) && s.people[0].hand === 0);

  // the top of a pyramid leans further than the row under it, and the one person of a small team leans faster
  const [solo, a, b, top] = s.people;
  assert.deepEqual([solo.row, a.row, b.row, top.row], [0, 0, 0, 1]);
  assert.deepEqual([a.slot, b.slot, top.slot], [0, 1, 0]);
  assert.ok(solo.up === 1 && top.up === 1 && a.up === 0.5 && top.far > a.far);
  near(solo.ra / a.ra, 3 ** 0.35, 1e-9);
  // the places go round the team from round to round
  const next = DH.newRound([0, 1, 1, 1], false, () => 0.5, 1);
  assert.deepEqual(next.people.map((p) => p.row), [0, 1, 0, 0]);
});

test('dahi handi: the pyramid climbs while everyone is nearly upright, and breaks the pot', () => {
  const s = DH.newRound([0, 0, 0, 1], false, seeded(3));
  assert.ok(DH.climbing(s, 0) && DH.climbing(s, 1), 'everyone starts upright');
  // the cream team holds everyone upright; the red player never touches the slider
  const order = pyramids(s, (who, round) => (who < 3 ? upright(who, round) : undefined));
  assert.deepEqual(order, [[0, 1, 2], [3]]);
  assert.equal(s.high[0], 1);
  near(s.t, 1 / DH.CLIMB, 0.5);
  assert.ok(s.high[1] < 0.7, `a pyramid that nobody holds is still far from its pot (${s.high[1].toFixed(2)})`);
  assert.equal(DH.step(s, DT).over, true);

  // one of three lets go: the pyramid stops, though the other two are upright
  const one = DH.newRound([0, 0, 0, 1], false, seeded(4));
  for (let k = 0; k < 120; k++) { [0, 1, 2].forEach((who) => DH.hold(one, who, upright(who, one))); DH.step(one, DT); }
  const before = one.high[0];
  near(before, 2 * DH.CLIMB, 0.01);
  DH.hold(one, 1, 0.5 + (DH.NEAR + 0.2) / (2 * DH.REACH) - DH.swayOf(one, 1) / (2 * DH.REACH));
  for (let k = 0; k < 30; k++) { [0, 2].forEach((who) => DH.hold(one, who, upright(who, one))); DH.step(one, DT); }
  assert.ok(!DH.climbing(one, 0) && one.high[0] < before + 10 * DH.CLIMB * DT, 'one person leans, and nobody climbs');
});

test('dahi handi: a person who leans right over brings the pyramid down a third, and then it finds its feet', () => {
  const s = DH.newRound([0, 0, 1], false, seeded(7));
  for (let k = 0; k < 600; k++) { [0, 1, 2].forEach((who) => DH.hold(s, who, upright(who, s))); DH.step(s, DT); }
  assert.ok(s.high[0] > 0.6 && s.high[1] === s.high[0], 'both climb together');
  const tip = () => DH.hold(s, 1, DH.swayOf(s, 1) >= 0 ? 1 : 0); // the slider at the end of the side they lean to
  let fell = [], before = 0;
  while (!fell.length && s.t < 15) { before = s.high[0]; tip(); DH.hold(s, 0, upright(0, s)); DH.hold(s, 2, upright(2, s)); fell = DH.step(s, DT).fell; }
  assert.deepEqual(fell, [1]);
  near(s.high[0], before - DH.DROP, 1e-9);
  assert.equal(s.people[1].lean, 0, 'they stand up again');
  const down = s.high[0], at = s.t;
  // the slider stays at that end: no second fall, and no climbing, while the pyramid finds its feet; then they fall again
  for (fell = []; !fell.length && s.t < 20;) {
    assert.equal(s.high[0], down);
    tip();
    DH.hold(s, 0, upright(0, s));
    fell = DH.step(s, DT).fell;
  }
  assert.deepEqual(fell, [1]);
  near(s.t, at + DH.STEADY, DT * 2);
  assert.equal(s.high[0], Math.max(0, down - DH.DROP));
  for (let k = 0; k < 600; k++) DH.step(s, DT);
  assert.equal(s.high[0], 0, 'never under the ground');
  assert.ok(s.people.every((p) => Math.abs(p.lean) <= 1));
});

test('dahi handi: a player who is away stands upright alone; the time limit gives the round to the higher pyramid', () => {
  const s = DH.newRound([0, 0, 1, 1], false, seeded(11)), away = (who) => who === 1 || who >= 2;
  const order = pyramids(s, (who, round) => (who === 0 ? upright(0, round) : undefined), away);
  assert.deepEqual(order, [[0, 1], [2, 3]], 'the team with someone at a phone climbs; the team with nobody there does not');
  assert.deepEqual([s.high[0], s.high[1], s.people[1].lean], [1, 0, 0]);

  const still = DH.newRound([0, 1], false, seeded(2));
  const shared = pyramids(still, () => undefined);
  everyone(shared, 2);
  near(still.t, DH.LIMIT, DT);
  assert.ok(Math.max(...still.high) < 0.5, `nobody touches a slider: nobody gets to the pot (${still.high})`);
  const quick = DH.newRound([0, 1], true, seeded(2));
  assert.deepEqual(pyramids(quick, (who, round) => (who === 1 ? upright(1, round) : 0)), [[1], [0]]);
  near(quick.t, DH.SHORT_LIMIT, DT);
});

test('dahi handi: whole games with random sliders end by themselves, for every split of the teams', () => {
  const rnd = seeded(17);
  for (const sides of SPLITS) {
    for (const quick of [false, true]) {
      let turn = 0;
      wholeGame(sides.length, quick ? 1 : 3, () => {
        const s = DH.newRound(sides, quick, rnd, turn++), often = 0.01 + rnd() * 0.1, wild = rnd() < 0.5;
        const order = pyramids(s, (who, round) => (rnd() < often ? (wild ? rnd() : upright(who, round) + (rnd() - 0.5) * 0.3) : undefined), (who) => who === 1 && sides.length > 4);
        assert.ok(s.t <= (quick ? 8 : 40) + DT && s.high.every((h) => h >= 0 && h <= 1));
        return order;
      });
    }
  }
});
