// Kite Fight: every kite's string runs from its flyer on the ground up to the kite. Where two strings cross, the
// faster kite saws at the slower kite's string; a string sawn through is cut and its kite drifts away, out.
// The sky is 16 wide and 9 high (y grows downward). No DOM and no timers, so Node can test it (test/v9-k.test.js).
import { body, steer, walk, keepIn } from '../../kit/field.js';

export const W = 16, H = 9; // the field, in units
export const GROUND = 8.2; // y of the ground line: the flyers stand on it and the strings start there
export const KITE = 0.55; // radius of a kite, units
const LOW = 7; // y: no kite flies lower than this, so a string always has some length
const SPEED = 5; // units a second at full tilt
const SNAP = 5; // how fast a kite follows its stick (kit/field.js): it floats
export const CUT = 0.6; // seconds of sawing that cut a string
const CLEAR = 1; // units a second: a kite saws only when it is this much faster than the other
const MEND = 0.25; // seconds of sawing a string gets back for each second it is left alone
const GUST_EVERY = 8, GUST_LASTS = 2; // seconds from one gust to the next, and how long one blows
const GUST_WARN = 1; // seconds: the gust's way is shown this long before it blows
const GUST_PUSH = 2.5; // units a second that a gust adds to every kite
const DRIFT = 2; // units a second: how fast a cut kite rises away

// A gust that starts at `at`, mostly sideways: (dx, dy) is its way, of length 1.
function newGust(at, rnd) {
  const a = (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 1.2;
  return { at, dx: Math.cos(a), dy: Math.sin(a) };
}

// The flyers stand in a row along the ground; each kite starts above its flyer, high and low in turn.
// limit: seconds, after which the kites still up share the round.
export function newRound(players, limit = 60, rnd = Math.random) {
  const kites = Array.from({ length: players }, (_, i) => {
    const ax = (i + 0.5) * W / players;
    return body(ax, 3 + (i % 2) * 2, KITE, { ax, up: true, wear: 0, sawn: false, speed: 0 }); // ax: where its string starts
  });
  return { t: 0, limit, kites, gone: [], sparks: [], gust: newGust(GUST_EVERY - 2, rnd) }; // gone: the cut kites, first cut first
}

// What the gust is doing: 0 nothing, 1 its way is shown, 2 it blows.
export const gustState = (s) => (s.t >= s.gust.at ? 2 : s.t >= s.gust.at - GUST_WARN ? 1 : 0);

// The stick of a kite: x and y from -1 to 1. False for anything else.
export const fly = (s, who, x, y) => steer(s.kites[who], x, y);

// Where the strings of two kites cross: [x, y], or null. Both strings start on the ground line.
function crossing(a, b) {
  const ax = a.x - a.ax, ay = a.y - GROUND, bx = b.x - b.ax, by = b.y - GROUND, d = ax * by - ay * bx;
  if (d === 0) return null;
  const t = ((b.ax - a.ax) * by) / d, u = ((b.ax - a.ax) * ay) / d;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [a.ax + ax * t, GROUND + ay * t] : null;
}

// The order of the round: the kites still up share first place, then the cut ones, last cut first.
export const order = (s) => [s.kites.flatMap((k, who) => (k.up ? [who] : [])), ...[...s.gone].reverse()].filter((group) => group.length);

// One step. Returns { cut: [{ who, by }], frayed: [who whose string has just begun to be sawn],
// gust: 1 when a gust's way is first shown, 2 when it starts to blow, done: the order when the round is over }.
// s.sparks is every crossing that is being sawn now: { x, y, on, by }.
export function step(s, dt, rnd = Math.random) {
  const out = { cut: [], frayed: [], gust: 0, done: null }, before = gustState(s);
  s.t += dt;
  if (s.t >= s.gust.at + GUST_LASTS) s.gust = newGust(s.gust.at + GUST_EVERY, rnd);
  const now = gustState(s);
  if (now && now !== before) out.gust = now;

  for (const k of s.kites) {
    const px = k.x, py = k.y;
    if (k.up) {
      walk(k, dt, SPEED, SNAP);
      if (now === 2) { k.x += s.gust.dx * GUST_PUSH * dt; k.y += s.gust.dy * GUST_PUSH * dt; }
      keepIn(k, 0, 0, W, LOW);
    } else { k.x += k.vx * dt; k.y += k.vy * dt; } // cut: it drifts away
    k.speed = Math.hypot(k.x - px, k.y - py) / dt; // as it really moved: a kite held by the edge is slow
  }

  const up = s.kites.flatMap((k, who) => (k.up ? [who] : [])), saws = new Map(); // who is sawn -> by whom
  s.sparks = [];
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
    const a = s.kites[up[i]], b = s.kites[up[j]], at = crossing(a, b);
    if (!at || Math.abs(a.speed - b.speed) < CLEAR) continue;
    const [by, on] = a.speed > b.speed ? [up[i], up[j]] : [up[j], up[i]];
    s.kites[on].wear += dt;
    saws.set(on, by);
    s.sparks.push({ x: at[0], y: at[1], on, by });
  }
  const cut = [];
  for (const who of up) {
    const k = s.kites[who];
    if (saws.has(who) && !k.sawn) out.frayed.push(who);
    k.sawn = saws.has(who);
    if (!k.sawn) k.wear = Math.max(0, k.wear - MEND * dt);
    if (k.wear < CUT) continue;
    Object.assign(k, { up: false, sawn: false, vx: s.gust.dx * DRIFT / 2, vy: -DRIFT });
    cut.push(who);
    out.cut.push({ who, by: saws.get(who) });
  }
  if (cut.length) { s.gone.push(cut); s.sparks = s.sparks.filter((spark) => s.kites[spark.on].up && s.kites[spark.by].up); }
  if (up.length - cut.length <= 1 || s.t >= s.limit) out.done = order(s);
  return out;
}
