// What the games played with a stick on an open floor share: a body that goes the way its stick is held, stays
// on the floor and bumps into walls and other bodies. A body is { x, y, r, vx, vy, sx, sy }, in the game's own
// units. No DOM and no timers in here, so Node can test it.

export const body = (x, y, r, more) => ({ x, y, r, vx: 0, vy: 0, sx: 0, sy: 0, ...more });

// The stick of a body: x and y from -1 to 1 (y grows downward). A push past full tilt counts as full tilt.
// Returns false, and changes nothing, for anything that is not two numbers: a phone's message is untrusted.
export function steer(b, x, y) {
  if (!b || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  const len = Math.hypot(x, y);
  b.sx = len > 1 ? x / len : x;
  b.sy = len > 1 ? y / len : y;
  return true;
}

// One step of a body: its speed goes toward where the stick points, then it moves. speed: units a second at
// full tilt. snap: how fast the speed follows the stick; 12 feels direct, 3 feels like ice.
export function walk(b, dt, speed, snap = 12) {
  const k = Math.min(1, snap * dt);
  b.vx += (b.sx * speed - b.vx) * k;
  b.vy += (b.sy * speed - b.vy) * k;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}

// Keep a body inside the box from (x0, y0) to (x1, y1). A wall stops the speed toward it. Returns true if it touched.
export function keepIn(b, x0, y0, x1, y1) {
  let hit = false;
  if (b.x < x0 + b.r) { b.x = x0 + b.r; b.vx = Math.max(0, b.vx); hit = true; }
  if (b.x > x1 - b.r) { b.x = x1 - b.r; b.vx = Math.min(0, b.vx); hit = true; }
  if (b.y < y0 + b.r) { b.y = y0 + b.r; b.vy = Math.max(0, b.vy); hit = true; }
  if (b.y > y1 - b.r) { b.y = y1 - b.r; b.vy = Math.min(0, b.vy); hit = true; }
  return hit;
}

// The space between two bodies: under 0 they overlap.
export const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
// Do they touch? reach widens it: a tag works from a little way off.
export const touching = (a, b, reach = 0) => gap(a, b) < reach;

// Two bodies that overlap are moved apart. share: how much of the move the first one takes (0.5 is half each,
// 0 leaves the first where it is). Returns true when they touched.
export function apart(a, b, share = 0.5) {
  const over = -gap(a, b);
  if (over <= 0) return false;
  let dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
  a.x -= dx * over * share; a.y -= dy * over * share;
  b.x += dx * over * (1 - share); b.y += dy * over * (1 - share);
  return true;
}

// A body against a wall [x0, y0, x1, y1]: it is moved out of the wall. Returns true when it touched.
export function outOf(b, [x0, y0, x1, y1]) {
  const nx = Math.max(x0, Math.min(b.x, x1)), ny = Math.max(y0, Math.min(b.y, y1));
  const dx = b.x - nx, dy = b.y - ny, d = Math.hypot(dx, dy);
  if (d >= b.r) return false;
  if (d > 0) { b.x = nx + (dx / d) * b.r; b.y = ny + (dy / d) * b.r; return true; }
  // The middle of the body is inside the wall: out through the nearest side.
  const [far, ax, ay] = [[b.x - x0, -1, 0], [x1 - b.x, 1, 0], [b.y - y0, 0, -1], [y1 - b.y, 0, 1]].sort((p, q) => p[0] - q[0])[0];
  b.x += ax * (far + b.r);
  b.y += ay * (far + b.r);
  return true;
}
