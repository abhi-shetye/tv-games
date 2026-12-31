// Dahi Handi: each team builds a human pyramid under a pot, and every player is one person in it. Each person
// leans by themselves, and their player holds them upright with a slider. While everyone in a pyramid is nearly
// upright it climbs toward its pot; a person who leans right over brings it down a third of the way.
// No DOM and no timers, so Node can test it (test/v9-e.test.js).
import { membersOf, teamOrder } from '../../kit/teams.js';

export const NEAR = 0.3; // a person who leans less than this is nearly upright. A lean of 1 is right over
export const REACH = 1.5; // how far the slider moves a person: this much lean from its middle to either end. More than the widest sway
const SWAY = 0.9; // how far a person in the top row leans by themselves at the start
const LOW = 0.6; // the bottom row of a tall pyramid leans this share of what the top row does
const RATE = 0.45; // how fast the lean swings at the start, in radians of its wave a second
const HIGHER = 1.5, LATER = 0.01; // the sway grows: by this share when the pyramid is at the pot, and by this share every second
const EASE = 0.35; // a pyramid of m people sways slower by m to the power of this: all must be upright at once, so each gets an easier job
const FOLLOW = 8; // how fast a person follows the slider and their own sway (1/s): higher is more direct
export const CLIMB = 1 / 16; // of the way to the pot, a second, while everyone is nearly upright
export const DROP = 1 / 3; // of the way: what a person who leans right over costs
export const STEADY = 1.5; // seconds after a fall in which the pyramid finds its feet: it does not climb and cannot fall again
export const LIMIT = 40, SHORT_LIMIT = 8; // seconds: then the higher pyramid takes the round

// The rows of a pyramid of m people, from the ground up, as the number of people in each: the narrowest base that
// holds them, and one fewer in every row above it. Two people stand one on the other.
export function rowsOf(m) {
  if (m === 2) return [1, 1];
  let size = 1;
  while ((size * (size + 1)) / 2 < m) size++;
  const rows = [];
  for (let left = m; left > 0; size--) { rows.push(Math.min(size, left)); left -= rows.at(-1); }
  return rows;
}

// sides: 0 or 1 for each player. turn: the number of the round, so that the places go round the team.
// A person: { side, row (0 is on the ground), slot (from the left in the row), up (how high: 1 is the top row),
// far (their share of the sway), lean (-1 right over to the left, 1 to the right), hand (where the slider holds
// them) } and their own wave.
export function newRound(sides, quick = false, rnd = Math.random, turn = 0) {
  const people = sides.map(() => null);
  const rows = [0, 1].map((side) => {
    const team = membersOf(sides, side), sizes = rowsOf(team.length), slow = team.length ** -EASE;
    let k = turn;
    sizes.forEach((size, row) => {
      for (let slot = 0; slot < size; slot++) {
        const first = rnd() < 0.5 ? 0 : Math.PI, rate = RATE * slow * (0.8 + rnd() * 0.4), up = (row + 1) / sizes.length; // which way they lean first, and how fast
        people[team[k++ % team.length]] = { side, row, slot, up, far: LOW + (1 - LOW) * up, lean: 0, hand: 0, a: first, b: first, first, ra: rate, rb: rate * (1.5 + rnd() * 0.4) };
      }
    });
    return sizes;
  });
  return {
    t: 0, sides, rows, people, limit: quick ? SHORT_LIMIT : LIMIT, over: false,
    high: [0, 0], // how far each pyramid has climbed: 1 is at the pot
    steady: [0, 0], // each pyramid finds its feet until then
  };
}

// The slider of a player: 0 at its left end, 1 at its right end. False, and nothing changes, for anything else.
export function hold(s, who, p) {
  const person = Number.isInteger(who) ? s.people[who] : null;
  if (!person || !Number.isFinite(p)) return false;
  person.hand = (Math.min(1, Math.max(0, p)) - 0.5) * 2 * REACH;
  return true;
}

// How much stronger the sway of a pyramid is than at the start: it grows as the pyramid climbs, and with time.
// The lean gets this much wider, and this much faster as well.
const growth = (s, side) => Math.sqrt(1 + HIGHER * s.high[side] + LATER * s.t);

// How far a person leans by themselves just now: more the higher they stand and the higher the pyramid has climbed.
export function swayOf(s, who) {
  const p = s.people[who];
  return SWAY * p.far * growth(s, p.side) * (0.65 * Math.sin(p.a) + 0.35 * Math.sin(p.b));
}

// The players of a side who are at their phones.
const present = (s, side, away) => membersOf(s.sides, side).filter((who) => !away(who));
// Does this pyramid climb just now? Everyone in it is nearly upright, and it is not finding its feet after a fall.
export const climbing = (s, side, away = () => false) => {
  const team = present(s, side, away);
  return team.length > 0 && s.t >= s.steady[side] && team.every((who) => Math.abs(s.people[who].lean) <= NEAR);
};

// One step. A person whose player is away stands upright by themselves; a pyramid with nobody at a phone does not
// climb. Returns { fell: the players who leant right over just now, over }.
export function step(s, dt, away = () => false) {
  const out = { fell: [], over: s.over };
  if (s.over) return out;
  s.t += dt;
  s.people.forEach((p, who) => {
    if (away(who)) { p.lean = 0; return; }
    p.a += p.ra * growth(s, p.side) * dt;
    p.b += p.rb * growth(s, p.side) * dt;
    p.lean = Math.min(1, Math.max(-1, p.lean + (swayOf(s, who) + p.hand - p.lean) * Math.min(1, FOLLOW * dt)));
  });
  for (const side of [0, 1]) {
    if (s.t < s.steady[side]) continue;
    const down = present(s, side, away).find((who) => Math.abs(s.people[who].lean) >= 1);
    if (down !== undefined) {
      const p = s.people[down];
      Object.assign(p, { lean: 0, a: p.first, b: p.first }); // they stand up again, and their sway starts afresh
      s.high[side] = Math.max(0, s.high[side] - DROP);
      s.steady[side] = s.t + STEADY;
      out.fell.push(down);
    } else if (climbing(s, side, away)) s.high[side] = Math.min(1, s.high[side] + CLIMB * dt);
  }
  out.over = s.over = s.high.some((h) => h >= 1) || s.t >= s.limit;
  return out;
}

// The order of the round as groups of players: the team whose pyramid is higher, then the other. Level ones share.
export const order = (s) => teamOrder(s.sides.map((_, who) => who), s.sides, s.high);
