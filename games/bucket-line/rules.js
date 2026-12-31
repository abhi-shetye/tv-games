// Bucket Line: each team stands in a line from the well to its tank, and a bucket goes down the line. Tap Pass
// while the bucket is with you; too early or too late spills it, and it starts again at the well. The bucket
// keeps to its own pace: a trip from the well to the tank takes a line of one as long as a line of fifteen.
// No DOM and no timers, so Node can test it (test/v9-e.test.js).
import { membersOf, teamOrder } from '../../kit/teams.js';

export const WINDOW = 0.45; // seconds a bucket is with a player: half of it before the bucket is level with them, half after
export const EARLY = 0.6; // seconds: a tap up to this long before the bucket is with you spills it; before that, a tap does nothing
export const TRIP = 3.6, SHORT_TRIP = 2; // seconds from the well to the last player, for a line of any length: a round, a quick one
export const QUICKEN = 0.9; // every full bucket in a tank makes that line's next trips this much shorter
export const TANK = 6, SHORT_TANK = 2; // full buckets that fill a tank
export const LIMIT = 40, SHORT_LIMIT = 8; // seconds: then the fuller tank takes the round
export const TWO = 4; // a line of this many players has two buckets, each of half the size
const APART = 0.25; // of a trip: two buckets of one line leave the well at least this far apart
const HEAD = 1; // seconds: the bucket that starts half way down a line has been passed on by everyone it reaches before this
export const SPLASH = 0.6; // seconds a spill stays in s.splashes, for the TV to draw

// When bucket b is level with player j of a line of m.
const levelAt = (b, j, m) => b.start + (b.trip * (j + 1)) / m;

// sides: 0 or 1 for each player. A line is its team's players in seat order; the first stands next to the well.
// A line with two buckets starts with one of them half way to the tank, so that its two halves are in the tank
// when the one bucket of a short line is.
export function newRound(sides, quick = false) {
  const lines = [0, 1].map((side) => membersOf(sides, side)), trip = quick ? SHORT_TRIP : TRIP;
  return {
    t: 0, sides, lines, trip, tank: quick ? SHORT_TANK : TANK, limit: quick ? SHORT_LIMIT : LIMIT, over: false,
    tanks: [0, 0], // full buckets in each tank
    sent: [0, 0], // when the last bucket of each line left the well
    // start: when it leaves the well; trip: how long its trip takes; got: the players who have passed it on
    buckets: lines.map((line) => Array.from({ length: line.length >= TWO ? 2 : 1 }, (_, i) => {
      const b = { start: i ? -trip / 2 : 0, trip, got: Array(line.length).fill(false) };
      b.got = b.got.map((_, j) => levelAt(b, j, line.length) < HEAD * i);
      return b;
    })),
    splashes: [], // { side, f: how far down the line (0 to 1), t: when, who: the player who spilled it }
  };
}
// How far down the line a bucket is: 0 at the well, 1 at the last player.
export const whereOf = (s, b) => Math.min(1, Math.max(0, (s.t - b.start) / b.trip));
// Is a bucket with this player now?
export const withPlayer = (s, who) => {
  const line = s.lines[s.sides[who]], j = line.indexOf(who);
  return s.buckets[s.sides[who]].some((b) => !b.got[j] && b.start <= s.t && Math.abs(levelAt(b, j, line.length) - s.t) <= WINDOW / 2);
};

// The bucket goes back to the well and sets off again, at the pace its tank has earned.
function again(s, side, b) {
  b.got.fill(false);
  b.trip = s.trip * QUICKEN ** s.tanks[side];
  b.start = s.sent[side] = Math.max(s.t, s.sent[side] + b.trip * APART);
}
function spill(s, side, b, who) {
  s.splashes.push({ side, f: whereOf(s, b), t: s.t, who });
  again(s, side, b);
}
// Everyone has passed it on: it goes into the tank. True when it did.
function pour(s, side, b) {
  if (!b.got.every(Boolean)) return false;
  s.tanks[side] += 1 / s.buckets[side].length;
  again(s, side, b);
  return true;
}

// A tap on Pass. It is for the next bucket on its way to this player. Returns 'pass', 'fill' (and that was the
// last player: it is in the tank), 'early' (spilled), 'wait' (no bucket is near: nothing happens) or false (not
// a player, or the round is over).
export function pass(s, who) {
  const side = Number.isInteger(who) ? s.sides[who] : undefined, line = s.lines[side];
  if (!line || s.over) return false;
  const j = line.indexOf(who);
  let b = null, due = Infinity;
  for (const c of s.buckets[side]) {
    const at = levelAt(c, j, line.length);
    if (c.start <= s.t && !c.got[j] && at < due) { b = c; due = at; }
  }
  if (!b || due - s.t > WINDOW / 2 + EARLY) return 'wait';
  if (due - s.t > WINDOW / 2) { spill(s, side, b, who); return 'early'; }
  b.got[j] = true;
  return pour(s, side, b) ? 'fill' : 'pass';
}

// One step. A bucket that a player has let go by spills. A player who is away passes every bucket on; a line
// with nobody at a phone stands still. Returns { late: the players who were too late, fills: the sides whose
// tank got a bucket, over }.
export function step(s, dt, away = () => false) {
  const out = { late: [], fills: [], over: s.over };
  if (s.over) return out;
  s.t += dt;
  s.splashes = s.splashes.filter((p) => s.t - p.t < SPLASH);
  s.lines.forEach((line, side) => {
    if (line.every(away)) { // nobody there: the buckets wait where they are
      for (const b of s.buckets[side]) b.start += dt;
      s.sent[side] += dt;
      return;
    }
    for (const b of s.buckets[side]) {
      for (let j = 0; j < line.length; j++) {
        const at = levelAt(b, j, line.length);
        if (s.t < at) break; // it has not come this far
        if (b.got[j]) continue;
        if (away(line[j])) { b.got[j] = true; if (pour(s, side, b)) { out.fills.push(side); break; } } else if (s.t > at + WINDOW / 2) { spill(s, side, b, line[j]); out.late.push(line[j]); break; }
      }
    }
  });
  out.over = s.over = s.tanks.some((n) => n > s.tank - 1e-9) || s.t >= s.limit;
  return out;
}

// The order of the round as groups of players: the team with the fuller tank, then the other. Level tanks share.
export const order = (s) => teamOrder(s.sides.map((_, who) => who), s.sides, s.tanks);
