// Statues: everyone runs toward a watcher who keeps turning round. Run while it looks away; whoever it sees
// moving goes back to the start. The track is 1 long. No DOM and no timers, so Node can test it
// (test/v9-h.test.js).
import { rankBy } from '../../kit/rules.js';

export const SPEED = 0.1; // tracks a second at a full run: ten seconds of running from the start to home
export const START_UP = 0.3; // seconds from standing to a full run
export const STOP = 0.2; // seconds from a full run to standing
export const AWAY = [1.5, 4]; // seconds the watcher looks away: the least and the most
export const WARN = 0.45; // seconds of warning before it turns
export const WATCH = [1.2, 2.5]; // seconds it watches: the least and the most
export const GRACE = 0.25; // seconds after the turn in which moving is still forgiven
export const HOMES = 3; // the round ends when this many are home
export const LIMIT = 60; // seconds a round lasts at most

const between = ([least, most], rnd) => least + rnd() * (most - least);

// eye: 'away', 'warn' (still looking away, about to turn) or 'watch'. left: seconds until the eye changes.
// seen: seconds it has watched. A runner: x from 0 (start) to 1 (home), v its speed, on: the button is held,
// caught: sent back, and held at the start until the watcher looks away again. home: when it got home, or 0.
export function newRound(players, limit = LIMIT, rnd = Math.random) {
  return {
    t: 0, limit, eye: 'away', left: between(AWAY, rnd), seen: 0, need: Math.max(1, Math.min(HOMES, players - 1)),
    runners: Array.from({ length: players }, () => ({ x: 0, v: 0, on: false, caught: false, home: 0, backs: 0 })),
  };
}

// A phone's button: 1 when it is pressed, 0 when it is let go. False, and nothing changes, for anything else.
export function hold(s, who, on) {
  const r = s.runners[who];
  if (!r || (on !== 0 && on !== 1)) return false;
  r.on = on === 1;
  return true;
}

// One step. Returns { eye, back, home, free }: the watcher's new state if it changed in this step, who was sent
// back, who got home, and who may leave the start again.
export function step(s, dt, rnd = Math.random) {
  const e = { eye: null, back: [], home: [], free: [] };
  s.t += dt;
  s.left -= dt;
  if (s.left <= 0) {
    if (s.eye === 'away') { s.eye = 'warn'; s.left = WARN; }
    else if (s.eye === 'warn') { s.eye = 'watch'; s.left = between(WATCH, rnd); s.seen = 0; }
    else {
      s.eye = 'away';
      s.left = between(AWAY, rnd);
      s.runners.forEach((r, who) => { if (r.caught) { r.caught = false; e.free.push(who); } });
    }
    e.eye = s.eye;
  }
  if (s.eye === 'watch') s.seen += dt;
  s.runners.forEach((r, who) => {
    if (r.home) return;
    const want = r.on && !r.caught ? SPEED : 0;
    r.v = want > r.v ? Math.min(want, r.v + (SPEED / START_UP) * dt) : Math.max(want, r.v - (SPEED / STOP) * dt);
    if (s.eye === 'watch' && s.seen > GRACE && r.v > 0) {
      Object.assign(r, { x: 0, v: 0, caught: true, backs: r.backs + 1 });
      e.back.push(who);
      return;
    }
    r.x += r.v * dt;
    if (r.x < 1) return;
    Object.assign(r, { x: 1, v: 0, home: s.t });
    e.home.push(who);
  });
  return e;
}

// A round is over when enough runners are home (three, or all but one in a small game), or when its time is up.
export const over = (s) => s.runners.filter((r) => r.home).length >= s.need || s.t >= s.limit;

// The order of a round as groups of players, best first: who got home first, then who got furthest. Runners home
// in the same step share, and so do runners who stand level.
export const order = (s) => rankBy(s.runners.map((r, who) => [who, r.home ? 1e6 - r.home : r.x]));
