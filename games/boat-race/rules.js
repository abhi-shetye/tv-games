// Boat Race: two snake boats, one for each team, and a drum. Every rower taps Row on the beat. A boat's speed is
// the average of its rowers' strokes, so a crew of one is as strong as a crew of eight.
// No DOM and no timers, so Node can test it (test/v9-e.test.js).
import { membersOf, teamOrder } from '../../kit/teams.js';

export const WINDOW = 0.14; // seconds: a tap this close to a beat is a good stroke
export const SPLASH = 0.25; // what a tap off the beat is worth, as a share of a good stroke
export const TOGETHER = 1 / 3; // what a beat is worth more when the whole crew hit it
export const SLOW = 0.9, FAST = 0.5; // seconds from one beat to the next: at the start, and at the quickest
const QUICKEN = 0.008; // seconds the gap shrinks with every beat
const LAG = 0.04; // seconds a tap is on its way from the phone: it counts as made this much earlier
const DRAG = 1.4; // a boat loses this share of its speed every second: it glides between the strokes
export const COURSE = 48, SHORT_COURSE = 6; // the way to the line, in good strokes of the whole crew: a race, a quick one
export const LIMIT = 60, SHORT_LIMIT = 8; // seconds: then the boat in front takes the round

// Seconds from beat k - 1 to beat k.
export const gapOf = (k) => Math.max(FAST, SLOW - k * QUICKEN);

// sides: 0 or 1 for each player. A boat's x goes from 0 to the length of the course.
export function newRound(sides, quick = false) {
  return {
    t: 0, sides, course: quick ? SHORT_COURSE : COURSE, limit: quick ? SHORT_LIMIT : LIMIT, over: false,
    n: 0, last: -Infinity, next: SLOW, // the number of the beat to come, when the beat before it was, and when it comes
    boats: [0, 1].map(() => ({ x: 0, v: 0, all: -9 })), // all: when the whole crew last hit a beat
    rowers: sides.map(() => ({ k: -1, good: false, at: -9, strokes: 0 })), // k: the last beat this rower tapped for
  };
}

// A tap on Row. It counts for the beat nearest to it, and one tap counts for each beat.
// Returns 'stroke' (on the beat), 'together' (and so was the rest of the crew), 'splash' (off the beat),
// 'soon' (that beat has had its tap) or false (not a rower, or the race is over). away(who): not at their phone.
export function row(s, who, away = () => false) {
  const p = Number.isInteger(who) ? s.rowers[who] : null;
  if (!p || s.over) return false;
  const t = s.t - LAG, k = t - s.last < s.next - t ? s.n - 1 : s.n;
  if (p.k >= k) return 'soon';
  const good = Math.abs(t - (k < s.n ? s.last : s.next)) <= WINDOW;
  Object.assign(p, { k, good, at: s.t });
  const side = s.sides[who], boat = s.boats[side], crew = membersOf(s.sides, side).filter((m) => m === who || !away(m));
  boat.v += ((good ? 1 : SPLASH) * DRAG) / crew.length; // a push of DRAG carries a boat 1 before it has faded
  if (!good) return 'splash';
  p.strokes++;
  if (!crew.every((m) => s.rowers[m].k === k && s.rowers[m].good)) return 'stroke';
  boat.v += TOGETHER * DRAG;
  boat.all = s.t;
  return 'together';
}

// One step. Returns { beat: the drum beat just now, over: a boat is home or the time is up }.
export function step(s, dt) {
  if (s.over) return { beat: false, over: true };
  s.t += dt;
  const beat = s.t >= s.next;
  if (beat) { s.last = s.next; s.n++; s.next += gapOf(s.n); }
  for (const b of s.boats) {
    b.v -= b.v * DRAG * dt;
    b.x = Math.min(s.course, b.x + b.v * dt);
  }
  s.over = s.boats.some((b) => b.x >= s.course) || s.t >= s.limit;
  return { beat, over: s.over };
}

// The order of the round as groups of players: the crew of the boat in front, then the other crew. Level boats share.
export const order = (s) => teamOrder(s.sides.map((_, who) => who), s.sides, s.boats.map((b) => b.x));
