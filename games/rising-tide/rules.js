// Rising Tide: a side view 16 wide and 9 high (y grows downward). Ledges slide down toward the sea along the
// bottom, slowly at first and then faster, and new ones come in at the top. Every piece runs left and right and
// jumps from ledge to ledge; a piece that touches the sea is out. No DOM and no timers, so Node can test it
// (test/v9-g.test.js).
import { rankBy } from '../../kit/rules.js';

export const W = 16, H = 9; // the field, in units
export const SEA = 8.3; // y of the sea's surface, in units
export const BODY = 0.36; // a piece's radius, in units
export const RUN = 5; // units a second at full tilt, on a ledge and in the air
export const GRAVITY = 24; // units a second, every second
export const JUMP = 10.3; // units a second, upward: with this gravity a jump clears about 2.2 units
export const ROW = 1.5; // units from one row of ledges up to the next
export const THICK = 0.22; // how thick a ledge is drawn, in units (it is a line to stand on)
const PER_ROW = 3; // ledges in a row: one in each third of the width, so the next row is always within a jump
const EDGE = BODY * 0.5; // units a piece's middle may be past the end of its ledge before it falls off
const LATE = 0.12; // seconds after walking off a ledge in which a jump still counts
const EARLY = 0.15; // seconds before landing in which a jump is kept, and done on landing

// How fast the ledges slide down, in units a second, t seconds into the round. Even a player who never misses a
// jump cannot keep up beyond about 3 units a second, so nobody stays dry much beyond 45 seconds.
export const fall = (t) => 0.5 + t * 0.06;
// How wide a new ledge is at most, in units: they get shorter as the round goes on.
const wide = (t) => Math.max(1.7, 3.2 - t * 0.02);

function newRow(y, t, rnd) {
  const part = W / PER_ROW;
  return Array.from({ length: PER_ROW }, (_, k) => {
    const w = wide(t) - rnd() * 0.7;
    return { x: k * part + rnd() * (part - w), y, w };
  });
}

// The pieces start in a row on one long ledge, with rows of ledges above them up to the top of the screen.
// t: how far into the slide the round starts (the test page starts late, when the ledges fall fast).
export function newRound(players, t = 0, rnd = Math.random) {
  const floor = { x: 0, y: 6, w: W };
  const s = { t, ledges: [floor], pieces: [] };
  for (let y = floor.y - ROW; y > -ROW; y -= ROW) s.ledges.push(...newRow(y, t, rnd));
  s.pieces = Array.from({ length: players }, (_, i) => ({
    x: (W * (i + 1)) / (players + 1), y: floor.y - BODY, vy: 0, sx: 0, on: floor, leftAt: -9, wantAt: -9, alive: true, outAt: 0,
  }));
  return s;
}

// The stick of a piece: only left and right count, from -1 to 1. It sets the speed itself, so a piece neither
// slides nor lags. Returns false, and changes nothing, for anything that is not a number.
export function steer(s, who, x) {
  const p = s.pieces[who];
  if (!p || !Number.isFinite(x)) return false;
  p.sx = Math.max(-1, Math.min(1, x));
  return true;
}

// The Jump button. The jump itself happens in step(): at once from a ledge, or on landing when the press came
// a moment early. False for a piece that is out.
export function jump(s, who) {
  const p = s.pieces[who];
  if (!p || !p.alive) return false;
  p.wantAt = s.t;
  return true;
}

// One step. Returns { died: [who, ...], jumped: [who, ...] }.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  const speed = fall(s.t), drop = speed * dt, out = { died: [], jumped: [] };
  for (const l of s.ledges) l.y += drop;
  s.ledges = s.ledges.filter((l) => l.y < H + 1);
  const top = Math.min(...s.ledges.map((l) => l.y));
  if (top > -ROW / 2) s.ledges.push(...newRow(top - ROW, s.t, rnd)); // the next row waits just above the screen

  const up = s.pieces.filter((p) => p.alive);
  for (const p of up) {
    p.x = Math.max(BODY, Math.min(W - BODY, p.x + p.sx * RUN * dt));
    if (p.on && (p.x < p.on.x - EDGE || p.x > p.on.x + p.on.w + EDGE)) { p.on = null; p.leftAt = s.t; } // walked off the end
    if (s.t - p.wantAt <= EARLY && (p.on || s.t - p.leftAt <= LATE)) {
      p.vy = -JUMP; p.on = null; p.leftAt = -9; p.wantAt = -9;
      out.jumped.push(s.pieces.indexOf(p));
    }
    if (p.on) { p.y = p.on.y - BODY; p.vy = speed; continue; } // it rides its ledge down
    const was = p.y + BODY; // where its feet were
    p.vy += GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y < BODY) { p.y = BODY; p.vy = Math.max(0, p.vy); } // the top of the screen
    // It lands on a ledge only from above: its feet were over the ledge before this step and are not now.
    const feet = p.y + BODY;
    const l = p.vy > 0 && s.ledges.find((k) => p.x >= k.x - EDGE && p.x <= k.x + k.w + EDGE && was <= k.y - drop + 1e-9 && feet >= k.y);
    if (l) { p.on = l; p.y = l.y - BODY; p.vy = speed; }
  }
  // Pieces do not pass through each other: two that overlap are moved apart sideways, so one can shove another off a ledge.
  for (let a = 0; a < up.length; a++) for (let b = a + 1; b < up.length; b++) {
    const p = up[a], q = up[b], over = BODY * 2 - Math.hypot(p.x - q.x, p.y - q.y);
    if (over <= 0) continue;
    const way = p.x <= q.x ? 1 : -1;
    p.x = Math.max(BODY, Math.min(W - BODY, p.x - way * over / 2));
    q.x = Math.max(BODY, Math.min(W - BODY, q.x + way * over / 2));
  }
  s.pieces.forEach((p, who) => {
    if (!p.alive || p.y + BODY < SEA) return;
    p.alive = false; p.on = null; p.outAt = s.t;
    out.died.push(who);
  });
  return out;
}

// A round is over when one piece is left dry, or when its time is up.
export const over = (s, limit) => s.pieces.filter((p) => p.alive).length < 2 || s.t >= limit;

// The order of a round as groups of players, best first: the pieces still dry, then the others, the last one
// out first. Pieces that went in during the same step share.
export const order = (s) => rankBy(s.pieces.map((p, who) => [who, p.alive ? 1e9 : p.outAt]));
