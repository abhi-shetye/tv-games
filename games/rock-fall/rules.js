// Rock Fall: rocks rain into a field 16 wide and 9 high, and every piece tries not to be under one.
// No DOM and no timers, so Node can test it (test/more-action.test.js).
import { rankBy } from '../../kit/rules.js';

export const W = 16, H = 9;
export const BODY = 0.34; // a piece's radius
export const SPEED = 6; // of a piece at full tilt, a second
export const WARN = 0.5; // seconds a new rock is still outside the field, with its mark on the edge
export const SIDES_FROM = 20; // seconds of rain before rocks also come in from the sides
const HIT = 0.9; // a rock is a lump, not a disc: a touch counts from this share of its radius

// Rocks a second, t seconds into the rain: one at first, about 15 at 40 seconds, about 29 at 60.
export const rate = (t) => 1 + t * 0.1 + t * t * 0.006;

// The pieces start in a row across the lower half. t: how far into the rain the round starts.
export function newRound(players, t = 0) {
  return {
    t, due: 0, rocks: [],
    pieces: Array.from({ length: players }, (_, i) => ({ x: (W * (i + 1)) / (players + 1), y: H * 0.7, sx: 0, sy: 0, alive: true, outAt: 0 })),
  };
}

// A new rock: later ones are bigger and faster. It starts outside the field, so far out that it meets the
// edge WARN seconds later. shape and spin are for the picture only.
function newRock(t, rnd) {
  const r = 0.35 + rnd() * (0.3 + t * 0.012), speed = (2.6 + t * 0.09) * (0.8 + rnd() * 0.4), far = r + speed * WARN;
  const rock = { x: rnd() * W, y: -far, vx: 0, vy: speed, r, shape: Math.floor(rnd() * 512), spin: rnd() * 2 - 1 };
  if (t > SIDES_FROM && rnd() < 0.25) {
    const left = rnd() < 0.5;
    Object.assign(rock, { x: left ? -far : W + far, y: r + rnd() * (H - r * 2), vx: left ? speed : -speed, vy: 0 });
  }
  return rock;
}

// A rock that is still wholly outside the field: its mark shows on the edge where it will come in.
export const waiting = (rock) => rock.y + rock.r <= 0 || rock.x + rock.r <= 0 || rock.x - rock.r >= W;
const gone = (rock) => rock.y - rock.r > H || (rock.vx > 0 && rock.x - rock.r > W) || (rock.vx < 0 && rock.x + rock.r < 0);

// The stick of a piece: x and y from -1 to 1. It sets the speed itself, so the piece neither slides nor lags.
export function steer(s, who, x, y) {
  const p = s.pieces[who];
  if (!p || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  const len = Math.max(1, Math.hypot(x, y));
  p.sx = x / len;
  p.sy = y / len;
  return true;
}

// One step. Returns { died: [who, ...] }: the pieces that touched a rock in this step.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  for (const p of s.pieces) {
    if (!p.alive) continue;
    p.x = Math.min(W - BODY, Math.max(BODY, p.x + p.sx * SPEED * dt));
    p.y = Math.min(H - BODY, Math.max(BODY, p.y + p.sy * SPEED * dt));
  }
  s.rocks = s.rocks.filter((rock) => { rock.x += rock.vx * dt; rock.y += rock.vy * dt; return !gone(rock); });
  for (s.due += rate(s.t) * dt; s.due >= 1; s.due--) s.rocks.push(newRock(s.t, rnd));
  const died = [];
  s.pieces.forEach((p, who) => {
    if (!p.alive || !s.rocks.some((rock) => Math.hypot(rock.x - p.x, rock.y - p.y) < BODY + rock.r * HIT)) return;
    p.alive = false;
    p.outAt = s.t;
    died.push(who);
  });
  return { died };
}

// A round is over when one piece is left, or when its time is up.
export const over = (s, limit) => s.pieces.filter((p) => p.alive).length < 2 || s.t >= limit;

// The order of a round as groups of players, best first: the pieces still in, then the others, the last one
// out first. Pieces that went out in the same step share.
export const order = (s) => rankBy(s.pieces.map((p, who) => [who, p.alive ? 1e9 : p.outAt]));
