// Air Hockey: the table is 2 wide and 1 high. The left side (side 0, the Cream team) defends the goal at x = 0,
// the right side (side 1, the Red team) the goal at x = 2. No DOM and no timers, so Node can test it (test/games.test.js).

export const PUCK = 0.035, MALLET = 0.065; // radii
export const GOAL = [0.31, 0.69]; // the goal mouth on both end boards, from y to y
export const MAX_SPEED = 3.4; // of the puck, table heights a second
const MALLET_SPEED = 9; // a mallet follows the finger this fast at most. With the two half steps below it cannot jump through the puck
const DRAG = 0.25, BOUNCE = 0.92;

// sides: 0 (left) or 1 (right) for each player (ctx.sides). A side's mallets start in a row down its half.
export function newGame(sides) {
  const s = { score: [0, 0], puck: { x: 1, y: 0.5, vx: 0, vy: 0 }, mallets: [] };
  sides.forEach((side, who) => {
    const n = sides.filter((x) => x === side).length, i = sides.slice(0, who).filter((x) => x === side).length; // this one is number i of n on its side
    const row = n > 1 ? 0.3 + (0.4 * i) / (n - 1) : 0.5;
    s.mallets.push({ side, x: side ? 1.75 : 0.25, y: row, tx: side ? 1.75 : 0.25, ty: row, vx: 0, vy: 0 });
  });
  serve(s, Math.random() < 0.5 ? 0 : 1);
  return s;
}

// The puck is put down, still, in front of one side.
export function serve(s, side) {
  Object.assign(s.puck, { x: side ? 1.35 : 0.65, y: 0.5, vx: 0, vy: 0 });
}

// A phone points at a spot of its own half: x and y from 0 to 1, as on its touchpad.
export function aim(s, who, x, y) {
  const m = s.mallets[who];
  if (!m || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  const px = Math.min(1, Math.max(0, x)), py = Math.min(1, Math.max(0, y));
  m.tx = Math.min(m.side ? 2 - MALLET : 0.98, Math.max(m.side ? 1.02 : MALLET, m.side + px));
  m.ty = Math.min(1 - MALLET, Math.max(MALLET, py));
  return true;
}

// One step. Returns { goal: the side that scored or null, hit: a mallet met the puck, wall: it met a board }.
// It is taken as two half steps, so a mallet can keep up with a fast finger and still never skip over the puck.
export function step(s, dt) {
  const out = { goal: null, hit: false, wall: false };
  for (let k = 0; k < 2 && out.goal == null; k++) half(s, dt / 2, out);
  return out;
}

function half(s, dt, out) {
  const p = s.puck;
  for (const m of s.mallets) {
    const dx = m.tx - m.x, dy = m.ty - m.y, far = Math.hypot(dx, dy), go = Math.min(far, MALLET_SPEED * dt);
    const mx = far ? (dx / far) * go : 0, my = far ? (dy / far) * go : 0;
    m.x += mx; m.y += my;
    m.vx = mx / dt; m.vy = my / dt;
  }
  const slow = Math.max(0, 1 - DRAG * dt);
  p.vx *= slow; p.vy *= slow;
  p.x += p.vx * dt; p.y += p.vy * dt;

  for (const m of s.mallets) {
    const dx = p.x - m.x, dy = p.y - m.y, dist = Math.hypot(dx, dy) || 1e-6, reach = PUCK + MALLET;
    if (dist >= reach) continue;
    const nx = dx / dist, ny = dy / dist;
    p.x = m.x + nx * reach; p.y = m.y + ny * reach; // the puck is pushed out of the mallet
    const closing = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
    if (closing < 0) { p.vx -= (1 + BOUNCE) * closing * nx; p.vy -= (1 + BOUNCE) * closing * ny; out.hit = true; }
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > MAX_SPEED) { p.vx *= MAX_SPEED / speed; p.vy *= MAX_SPEED / speed; }

  if (p.y < PUCK) { p.y = PUCK; p.vy = Math.abs(p.vy) * BOUNCE; out.wall = true; }
  if (p.y > 1 - PUCK) { p.y = 1 - PUCK; p.vy = -Math.abs(p.vy) * BOUNCE; out.wall = true; }
  const inMouth = p.y > GOAL[0] + PUCK * 0.5 && p.y < GOAL[1] - PUCK * 0.5;
  for (const side of [0, 1]) {
    const past = side ? p.x - (2 - PUCK) : PUCK - p.x; // how far the puck is into this end board
    if (past <= 0) continue;
    if (!inMouth) { p.x = side ? 2 - PUCK : PUCK; p.vx = (side ? -1 : 1) * Math.abs(p.vx) * BOUNCE; out.wall = true; } // a mallet can pin it here; it still cannot leave the table
    else if (past > PUCK * 2) { s.score[1 - side]++; out.goal = 1 - side; serve(s, side); }
  }
}
