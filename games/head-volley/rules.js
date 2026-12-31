// Head Volley: a side view 16 wide and 9 high (y grows downward) with a net in the middle. Every player is a
// round head that runs left and right on its own side and jumps. The ball falls, and bounces off heads, walls
// and the net; where it lands, the other team scores, and the next ball drops above the team that scored.
// The Cream team (side 0) has the left half. No DOM and no timers, so Node can test it (test/v9-g.test.js).
import { edgeOf, teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // the field, in units
export const FLOOR = 8.4; // y of the floor, in units
export const NET_X = W / 2, NET_TOP = 5.8; // the net: its place, and the y of its top, in units
export const NET_R = 0.12; // half the net's thickness, in units
export const HEAD = 0.6, BALL = 0.38; // radii, in units
// A team with fewer players has bigger and quicker heads: HEAD and RUN are times edgeOf() in kit/teams.js (1 to 1.3).
export const RUN = 5.5; // a head's speed at full tilt, in units a second
export const JUMP = 10.2; // units a second, upward: a head jumps about 2 units, just over the net
const GRAVITY = 26; // of a head, in units a second, every second
const BALL_GRAVITY = 10; // of the ball, in units a second, every second: it floats, so there is time to get under it
export const POP = 8; // units a second: the least speed a head gives the ball, so a ball never rests on a head
const LEAN = 0.15; // how far a header leans toward the net, as a share of the push: a head that stands still loses the ball forward
const BOUNCE = 0.8; // the share of its speed the ball keeps off a head, a wall or the net
export const MAX = 11; // units a second: the most speed a head gives the ball
export const SERVE_Y = 2.2; // y at which a new ball hangs before it drops, in units
export const SERVE_WAIT = 1.2; // seconds a new ball hangs
const EARLY = 0.15; // seconds before landing in which a jump is kept, and done on landing

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const serve = (s, side) => { s.wait = SERVE_WAIT; Object.assign(s.ball, { x: side ? W * 0.75 : W * 0.25, y: SERVE_Y, vx: 0, vy: 0 }); };

// sides: one 0 or 1 for each player. The heads of a team start spread over its half; the first ball goes to a
// side picked by rnd. A head is { x, y, r, side, speed, hits (its touches of the ball), ... }.
export function newRound(sides, rnd = Math.random) {
  const s = { t: 0, sides: [...sides], score: [0, 0], wait: 0, ball: { x: 0, y: 0, vx: 0, vy: 0 }, heads: [] };
  for (const side of [0, 1]) {
    const mine = sides.flatMap((v, who) => (v === side ? [who] : []));
    const edge = edgeOf(sides, side), r = HEAD * edge;
    mine.forEach((who, k) => {
      const x = ((k + 1) / (mine.length + 1)) * NET_X;
      s.heads[who] = { x: side ? W - x : x, y: FLOOR - r, vx: 0, vy: 0, r, sx: 0, side, speed: RUN * edge, wantAt: -9, hitAt: -9, hits: 0 };
    });
  }
  serve(s, rnd() < 0.5 ? 0 : 1);
  return s;
}

// The stick of a head: only left and right count, from -1 to 1. Returns false, and changes nothing, for anything
// that is not a number.
export function steer(s, who, x) {
  const h = s.heads[who];
  if (!h || !Number.isFinite(x)) return false;
  h.sx = clamp(x, -1, 1);
  return true;
}

// The Jump button. The jump itself happens in step(): at once from the floor, or on landing when the press came
// a moment early.
export function jump(s, who) {
  const h = s.heads[who];
  if (!h) return false;
  h.wantAt = s.t;
  return true;
}

// The ball against the net, a still disc of radius r at (x, y): it is moved out and bounces off. True on a touch.
function bounce(ball, x, y, r) {
  const dx = ball.x - x, dy = ball.y - y, d = Math.hypot(dx, dy);
  if (d >= r + BALL || !d) return false;
  const nx = dx / d, ny = dy / d, closing = ball.vx * nx + ball.vy * ny; // under 0: the ball comes at it
  ball.x = x + nx * (r + BALL);
  ball.y = y + ny * (r + BALL);
  if (closing < 0) { ball.vx -= (1 + BOUNCE) * closing * nx; ball.vy -= (1 + BOUNCE) * closing * ny; }
  return true;
}

// The ball against a head: it leaves straight out from the middle of the head, leaning a little toward the net.
// So a head right under the ball sends it up, and a head behind the ball sends it forward. Its speed is the
// speed they met at, less a little, plus the head's own; never under POP or over MAX. True on a touch.
function header(ball, h) {
  let dx = ball.x - h.x, dy = ball.y - h.y, d = Math.hypot(dx, dy);
  if (d >= h.r + BALL) return false;
  if (!d) { dy = -1; d = 1; }
  let nx = dx / d, ny = dy / d;
  ball.x = h.x + nx * (h.r + BALL);
  ball.y = h.y + ny * (h.r + BALL);
  nx += h.side ? -LEAN : LEAN;
  const len = Math.hypot(nx, ny) || 1;
  nx /= len; ny /= len;
  const closing = (ball.vx - h.vx) * nx + (ball.vy - h.vy) * ny; // under 0: they come together
  const speed = Math.min(MAX, Math.max(POP, -closing * BOUNCE + h.vx * nx + h.vy * ny));
  ball.vx = nx * speed;
  ball.vy = ny * speed;
  return true;
}

// One step. Returns { point: the side that scored or -1, headed: [who, ...] (new touches), bounced: the ball
// met a wall or the net }.
export function step(s, dt) {
  s.t += dt;
  const out = { point: -1, headed: [], bounced: false }, ball = s.ball;
  const half = (h) => (h.side ? [NET_X + NET_R + h.r, W - h.r] : [h.r, NET_X - NET_R - h.r]); // how far a head can go each way
  for (const h of s.heads) {
    const x = clamp(h.x + h.sx * h.speed * dt, ...half(h));
    h.vx = (x - h.x) / dt;
    h.x = x;
    const down = h.y >= FLOOR - h.r;
    if (down && s.t - h.wantAt <= EARLY) { h.vy = -JUMP; h.wantAt = -9; } else if (!down) h.vy += GRAVITY * dt;
    h.y += h.vy * dt;
    if (h.y >= FLOOR - h.r) { h.y = FLOOR - h.r; h.vy = 0; }
  }
  // Team-mates do not stand in each other: two heads that overlap are moved apart sideways.
  for (let a = 0; a < s.heads.length; a++) for (let b = a + 1; b < s.heads.length; b++) {
    const p = s.heads[a], q = s.heads[b], over = p.r + q.r - Math.hypot(p.x - q.x, p.y - q.y);
    if (p.side !== q.side || over <= 0) continue;
    const way = p.x <= q.x ? 1 : -1;
    p.x = clamp(p.x - way * over / 2, ...half(p));
    q.x = clamp(q.x + way * over / 2, ...half(q));
  }
  if (s.wait > 0) { s.wait -= dt; return out; } // the new ball hangs for a moment

  const left = ball.x < NET_X; // the half the ball is in: it changes only over the top of the net
  ball.vy += BALL_GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.x < BALL) { ball.x = BALL; ball.vx = Math.abs(ball.vx) * BOUNCE; out.bounced = true; }
  if (ball.x > W - BALL) { ball.x = W - BALL; ball.vx = -Math.abs(ball.vx) * BOUNCE; out.bounced = true; }
  if (ball.y < BALL) { ball.y = BALL; ball.vy = Math.abs(ball.vy) * BOUNCE; out.bounced = true; }
  // The net is a post with a round top: the ball meets the nearest point of its middle line.
  if (bounce(ball, NET_X, clamp(ball.y, NET_TOP, FLOOR), NET_R)) {
    out.bounced = true;
    if (ball.y < NET_TOP && Math.abs(ball.vx) < 0.5) ball.vx = ball.x < NET_X ? -0.6 : 0.6; // never balanced on top of the net
  }
  s.heads.forEach((h, who) => {
    if (!header(ball, h)) return;
    if (s.t - h.hitAt > 0.25) { h.hits++; out.headed.push(who); } // one touch, however many steps it lasts
    h.hitAt = s.t;
  });
  ball.x = clamp(ball.x, BALL, W - BALL); // a head cannot push it into a wall, or through the net
  if (ball.y > NET_TOP) ball.x = left ? Math.min(ball.x, NET_X - NET_R - BALL) : Math.max(ball.x, NET_X + NET_R + BALL);
  if (ball.y + BALL >= FLOOR) { // it landed: a point for the other team, and the next ball drops above them
    out.point = ball.x < NET_X ? 1 : 0;
    s.score[out.point]++;
    serve(s, out.point);
  }
  return out;
}

// The match is over when a team has `target` points, or when its time is up.
export const over = (s, target, limit) => Math.max(...s.score) >= target || s.t >= limit;

// The order of the match as groups of players: the team with more points, then the other. Level: one group.
export const order = (s) => teamOrder(s.heads.map((_, who) => who), s.sides, s.score);
