// Thin Ice: a floor of ice tiles, 16 by 9. A tile cracks when a piece steps on it and falls a moment later. Fall in
// and you are out; a leap carries you over a hole. Late in the round the tiles at the edge go by themselves. The
// last one dry takes the round. No DOM and no timers, so Node can test it (test/v9-i.test.js).
import { body, steer, walk, keepIn, apart } from '../../kit/field.js';

export const COLS = 16, ROWS = 9; // tiles; a tile is 1 unit square
export const GONE = -1; // s.ice[tile]: 0 is whole, GONE is open water, any other number is the time a cracked tile falls
const SPEED = 4.5; // units a second
const SNAP = 9; // how fast a piece follows its stick (12 is direct): it is ice, so it slides a little
export const FALL = 0.9; // seconds from the crack to the fall
export const GRACE = 1; // seconds at the start of a round in which no tile cracks under a piece
export const LEAP = 2, LEAP_TIME = 0.35, LEAP_WAIT = 1.5; // tiles a leap covers, seconds it is in the air, seconds between two leaps
export const MELT_AT = 25, MELT_EVERY = 0.25; // seconds: when the edge starts to go by itself, and from one of its tiles to the next
const QUICK_EVERY = 0.04; // seconds from one edge tile to the next in the quick game, where the edge goes from the start

export const radiusFor = (n) => Math.max(0.32, 0.44 - 0.012 * n); // units: the pieces are bigger when few play
export const tileAt = (x, y) => Math.min(COLS - 1, Math.max(0, Math.floor(x))) + Math.min(ROWS - 1, Math.max(0, Math.floor(y))) * COLS;

// Everyone starts in the middle of a tile of their own, in a ring, facing the middle of the floor.
export function newRound(n, quick = false, rnd = Math.random) {
  const r = radiusFor(n), turn = rnd() * Math.PI * 2;
  const b = Array.from({ length: n }, (_, who) => {
    const a = turn + (who / n) * Math.PI * 2;
    const x = Math.floor(COLS / 2 + Math.cos(a) * 5.5) + 0.5, y = Math.floor(ROWS / 2 + Math.sin(a) * 3) + 0.5;
    const far = Math.hypot(COLS / 2 - x, ROWS / 2 - y);
    // dry: still in the round. air: seconds of a leap still to go. fx, fy: the way the piece faces. leapAt: when it last leapt.
    return body(x, y, r, { dry: true, air: 0, leapAt: -9, fx: (COLS / 2 - x) / far, fy: (ROWS / 2 - y) / far });
  });
  return { t: 0, b, ice: Array(COLS * ROWS).fill(0), meltAt: quick ? 0 : MELT_AT, meltEvery: quick ? QUICK_EVERY : MELT_EVERY, melting: false, fell: [] };
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const stick = (s, who, x, y) => steer(s.b[who], x, y);

// The button: a leap of two tiles the way the stick points, or the way the piece faces when the stick is at rest.
// False when it cannot be: no such player, out, in the air, or too soon after the last leap.
export function leap(s, who) {
  const b = s.b[who];
  if (!b || !b.dry || b.air > 0 || s.t - b.leapAt < LEAP_WAIT) return false;
  face(b);
  Object.assign(b, { air: LEAP_TIME, leapAt: s.t, vx: (b.fx * LEAP) / LEAP_TIME, vy: (b.fy * LEAP) / LEAP_TIME });
  return true;
}

function face(b) {
  const len = Math.hypot(b.sx, b.sy);
  if (len > 0.2) { b.fx = b.sx / len; b.fy = b.sy / len; }
}

// One whole tile at the edge of what is left cracks by itself: the edge is the ring nearest the outside.
function melt(s, rnd) {
  let edge = [], low = Infinity;
  s.ice.forEach((v, k) => {
    if (v !== 0) return;
    const c = k % COLS, r = (k - c) / COLS, ring = Math.min(c, r, COLS - 1 - c, ROWS - 1 - r);
    if (ring < low) { low = ring; edge = [k]; } else if (ring === low) edge.push(k);
  });
  if (edge.length) s.ice[edge[Math.floor(rnd() * edge.length)]] = s.t + FALL;
}

// One step. Returns { fell: [who, ...], cracked: a tile cracked under a piece, melt: the edge began to go just
// now, order: the round's order when it is over (groups of players, best first), else null }.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  const ev = { fell: [], cracked: false, melt: false, order: null };
  const dry = s.b.filter((b) => b.dry);
  for (const b of dry) {
    if (b.air > 0) { // in the air: straight on, no steering
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.air = Math.max(0, b.air - dt);
      if (!b.air) { b.vx = 0; b.vy = 0; }
    } else {
      face(b);
      walk(b, dt, SPEED, SNAP);
    }
  }
  for (let i = 0; i < dry.length; i++) for (let j = i + 1; j < dry.length; j++) if (!dry[i].air && !dry[j].air) apart(dry[i], dry[j]);
  for (const b of dry) keepIn(b, 0, 0, COLS, ROWS);

  while (s.t >= s.meltAt) {
    s.meltAt += s.meltEvery;
    if (!s.melting) { s.melting = true; ev.melt = true; }
    melt(s, rnd);
  }
  s.ice.forEach((v, k) => { if (v > 0 && s.t >= v) s.ice[k] = GONE; });
  s.b.forEach((b, who) => { // what is under each piece that stands on the floor
    if (!b.dry || b.air > 0) return;
    const k = tileAt(b.x, b.y);
    if (s.ice[k] === GONE) { b.dry = false; ev.fell.push(who); } else if (s.ice[k] === 0 && s.t >= GRACE) { s.ice[k] = s.t + FALL; ev.cracked = true; }
  });
  if (ev.fell.length) s.fell.push(ev.fell);

  const left = s.b.flatMap((b, who) => (b.dry ? [who] : []));
  if (left.length < 2) ev.order = [left, ...[...s.fell].reverse()].filter((group) => group.length); // those who fell in the same step share a place
  return ev;
}
