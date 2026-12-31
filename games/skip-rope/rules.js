// Skip Rope: everyone stands in a row and one long rope swings over them. Whoever is on the ground when the rope
// passes their feet is out. No DOM and no timers, so Node can test it (test/v9-h.test.js).
import { rankBy } from '../../kit/rules.js';

export const AIR = 0.42; // seconds a jump lasts
export const REST = 0.1; // seconds on the ground before the next jump: tapping as fast as you can is no way to skip
export const FIRST = 1.6; // seconds the first turn of the rope takes
export const LEAST = 0.55; // seconds the quickest turn takes
export const QUICKER = 0.95; // every turn takes this share of the time of the one before
export const ODD_FROM = 6; // from this turn on, a turn may change pace
export const ODD = 0.35; // the chance that such a turn does
export const ODD_PACE = [0.7, 1.45]; // an odd turn takes this share of the usual time: a quick one or a slow one
export const LIMIT = 50; // seconds: then everyone still skipping shares the round

// a: how far round the rope is, from 0 (it has just passed the feet) over 0.5 (overhead) to 1 (at the feet again).
// pace: seconds this turn takes. usual: what it would take without a change of pace. up: when a player last jumped.
export function newRound(players, first = FIRST, limit = LIMIT) {
  return {
    t: 0, limit, turn: 0, a: 0, pace: first, usual: first,
    row: Array.from({ length: players }, () => ({ alive: true, up: -9, outAt: 0 })),
  };
}

const inAir = (s, p) => s.t - p.up < AIR;

// How high a player is, for the picture: 0 on the ground, 1 at the top of a jump.
export function lift(s, who) {
  const k = (s.t - s.row[who].up) / AIR;
  return k >= 0 && k < 1 ? 4 * k * (1 - k) : 0;
}

// A phone's tap. False, and nothing happens, for a player who is out, in the air or only just down.
export function jump(s, who) {
  const p = s.row[who];
  if (!p || !p.alive || s.t - p.up < AIR + REST) return false;
  p.up = s.t;
  return true;
}

// One step. Returns { passed, caught }: whether the rope passed the feet in this step, and whom it caught.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  s.a += dt / s.pace;
  if (s.a < 1) return { passed: false, caught: [] };
  s.a -= 1;
  s.turn++;
  const caught = [];
  s.row.forEach((p, who) => {
    if (!p.alive || inAir(s, p)) return;
    p.alive = false;
    p.outAt = s.turn;
    caught.push(who);
  });
  // The pace of the turn that starts now. It is set before the rope goes up, so the whole turn shows it.
  s.usual = Math.max(LEAST, s.usual * QUICKER);
  const odd = s.turn + 1 >= ODD_FROM && rnd() < ODD;
  s.pace = odd ? Math.min(FIRST, Math.max(LEAST, s.usual * ODD_PACE[rnd() < 0.5 ? 0 : 1])) : s.usual;
  return { passed: true, caught };
}

// A round is over when one player is left, or when its time is up.
export const over = (s) => s.row.filter((p) => p.alive).length < 2 || s.t >= s.limit;

// The order of a round as groups of players, best first: those still skipping, then the others, the last one
// caught first. Players caught by the same turn share.
export const order = (s) => rankBy(s.row.map((p, who) => [who, p.alive ? 1e9 : p.outAt]));
