// Tin Can Alley: a fairground stall with three shelves. Things pop up on the shelves for a moment; every player
// has a crosshair and a gun. The first hit takes a can for a point. The star can is worth 3; the stall-keeper's
// cat costs 2. Most points when the time is up wins the round.
// The stall is 16 wide and 9 high. No DOM and no timers, so Node can test it (test/v9-k.test.js).
import { rankBy } from '../../kit/rules.js';

export const W = 16, H = 9; // the stall, in units
export const SHELVES = [2.5, 4.7, 6.9]; // y of the top of each shelf: the things stand on it
export const PLACES = [2, 4.4, 6.8, 9.2, 11.6, 14]; // x of the middle of each place on a shelf
export const CAN_W = 1, CAN_H = 1.3; // the size of a thing on a shelf, units
export const COUNTER = 7.7; // y of the top of the counter along the front: the crosshairs stay above it
export const POINTS = { can: 1, star: 3, cat: -2 };
export const RISE = 0.15; // seconds a thing takes to come up, and to go down again
export const AFTER = 0.3; // seconds a thing is kept after it went down, so the TV can show it fall
const LIFE = { can: [1.6, 2.5], star: [1.2, 1.2], cat: [1.6, 2.5] }; // seconds a thing stays up: from, to
const STAR = 0.08, CAT = 0.14; // the share of things that are a star can, and that are the cat
const SHOT_WAIT = 0.35; // seconds between two shots of one player
const REACH = 0.3; // units: a shot this close to a thing still hits it (a thumb on a small pad is not exact)
const GRACE = 0.12; // seconds: a thing that has just started to go down can still be hit (the phones lag a little)
const LAST = 1; // seconds before the end in which nothing new comes up
export const MARK = 0.25; // seconds the mark of a shot is shown
// Seconds between two things coming up: more players, more things.
const gapFor = (players) => Math.max(0.25, 0.8 - 0.07 * players);

const places = SHELVES.length * PLACES.length;
export const shelfOf = (thing) => Math.floor(thing.place / PLACES.length);
export const xOf = (thing) => PLACES[thing.place % PLACES.length];

// limit: seconds a round lasts. The crosshairs start in a row across the middle shelf.
export function newRound(players, limit = 45, rnd = Math.random) {
  return {
    t: 0, limit, things: [], marks: [], nextAt: 0.3 + rnd() * 0.3, // things: { place, kind, from, until, by: who hit it, or -1 }
    score: Array(players).fill(0), shotAt: Array(players).fill(-9),
    aims: Array.from({ length: players }, (_, who) => ({ x: (who + 0.5) * W / players, y: SHELVES[1] - CAN_H / 2 })),
  };
}

// Put a crosshair where the finger is: x and y from 0 to 1, the whole stall above the counter. False for anything else.
export function aim(s, who, x, y) {
  const a = s.aims[who];
  if (!a || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  a.x = Math.min(1, Math.max(0, x)) * W;
  a.y = Math.min(1, Math.max(0, y)) * COUNTER;
  return true;
}

// A shot where the crosshair is. Returns null when it is too soon after the last one (or there is no such
// player), or { kind: 'can', 'star', 'cat' or null for a miss, points }.
export function shoot(s, who) {
  const a = s.aims[who];
  if (!a || s.t - s.shotAt[who] < SHOT_WAIT) return null;
  s.shotAt[who] = s.t;
  const hit = s.things.find((thing) => thing.by < 0 && s.t >= thing.from && s.t < thing.until + GRACE
    && Math.abs(a.x - xOf(thing)) < CAN_W / 2 + REACH && a.y > SHELVES[shelfOf(thing)] - CAN_H - REACH && a.y < SHELVES[shelfOf(thing)] + REACH);
  s.marks.push({ x: a.x, y: a.y, at: s.t });
  if (!hit) return { kind: null, points: 0 };
  hit.by = who;
  hit.until = s.t; // it falls from now
  s.score[who] += POINTS[hit.kind];
  return { kind: hit.kind, points: POINTS[hit.kind] };
}

// The order of the round: most points first, equal points together.
export const order = (s) => rankBy(s.score.map((points, who) => [who, points]));

// One step: things that went down are cleared away, and now and then a new one comes up on a free place.
// Returns { done: the order when the time is up, or null }.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  s.things = s.things.filter((thing) => s.t < thing.until + AFTER);
  s.marks = s.marks.filter((mark) => s.t - mark.at < MARK);
  if (s.t >= s.nextAt && s.t < s.limit - LAST) {
    s.nextAt = s.t + gapFor(s.score.length) * (0.6 + rnd() * 0.8);
    const free = Array.from({ length: places }, (_, place) => place).filter((place) => !s.things.some((thing) => thing.place === place));
    if (free.length) {
      const roll = rnd(), kind = roll < STAR ? 'star' : roll < STAR + CAT ? 'cat' : 'can', [from, to] = LIFE[kind];
      s.things.push({ place: free[Math.floor(rnd() * free.length)], kind, from: s.t, until: s.t + from + rnd() * (to - from), by: -1 });
    }
  }
  return { done: s.t >= s.limit ? order(s) : null };
}
