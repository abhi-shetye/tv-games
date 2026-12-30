// Flap Race: fly through the gaps in a row of towers. The pure parts: the course, the fall and what counts
// as a crash. No DOM and no timers, so Node can test them (test/games.test.js). The screen is 1 high.

export const BODY = 0.028; // a flyer's radius
export const TOWER = 0.11; // how wide a tower is
export const SPACING = 0.72; // from one tower to the next
export const GRAVITY = 2.3, FLAP = 0.74; // the fall, and the speed upward a flap gives (screen heights a second)
export const SPEED = 0.42, FASTER = 0.006; // how fast the towers come, and how much faster each second

// The gap of tower number k: { y: its middle, h: its height }. Gaps get tighter as the course goes on, and
// the next gap is never further up or down than a flyer can reach.
export function gapOf(k, rnd, prev = 0.5) {
  const h = Math.max(0.25, 0.4 - k * 0.008);
  const reach = 0.3, lo = Math.max(0.12 + h / 2, prev - reach), hi = Math.min(0.88 - h / 2, prev + reach);
  return { y: lo + rnd() * (hi - lo), h };
}

// Does a flyer at (x, y) touch the tower whose left edge is at tx, with this gap? Also true on the floor.
export function crashes(x, y, tx, gap) {
  if (y + BODY >= 1) return true;
  const near = Math.max(tx, Math.min(x, tx + TOWER)); // the nearest point of the tower's column
  if (Math.abs(x - near) >= BODY) return false;
  const top = gap.y - gap.h / 2, bottom = gap.y + gap.h / 2;
  if (x >= tx && x <= tx + TOWER) return y - BODY < top || y + BODY > bottom; // inside the column: the gap's edges
  const dx = x - near; // beside the column: the two corners of the gap are what a flyer can clip
  return y < top || y > bottom || Math.hypot(dx, y - top) < BODY || Math.hypot(dx, y - bottom) < BODY;
}

function addTower(c, first, rnd) {
  const last = c.towers[c.towers.length - 1];
  c.towers.push({ x: last ? last.x + SPACING : first, gap: gapOf(c.made++, rnd, last ? last.gap.y : 0.5) });
}

// A course: six towers, the first with its left edge at `first`. Towers that leave the screen go to the back.
export function newCourse(first, rnd = Math.random) {
  const c = { towers: [], made: 0, dist: 0 };
  for (let k = 0; k < 6; k++) addTower(c, first, rnd);
  return c;
}

// Move the course on by dt, t seconds into the round. Returns the speed, so the fallen can drift off with it.
export function advance(c, t, dt, rnd = Math.random) {
  const speed = SPEED + t * FASTER;
  c.dist += speed * dt;
  for (const tower of c.towers) tower.x -= speed * dt;
  if (c.towers[0].x + TOWER < -0.1) { c.towers.shift(); addTower(c, 0, rnd); }
  return speed;
}

// One step of a flyer { x, y, vy }: it falls. The top of the screen is a ceiling, not a crash.
export function fall(f, dt) {
  f.vy += GRAVITY * dt;
  f.y += f.vy * dt;
  if (f.y < BODY) { f.y = BODY; f.vy = 0; }
}

export const hits = (c, f) => c.towers.some((tower) => crashes(f.x, f.y, tower.x, tower.gap));
