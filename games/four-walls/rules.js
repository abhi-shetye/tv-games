// Four Walls: a square table seen from above, one ball, and a paddle on every wall that a player guards.
// The table is 1 by 1, measured from its top left. No DOM and no timers, so Node can test it
// (test/more-action.test.js).
import { rankBy } from '../../kit/rules.js';

export const WALLS = ['left', 'right', 'bottom', 'top']; // player 0 guards the left wall, player 1 the right, and so on
export const BALL = 0.02; // the ball's radius
export const PAD = 0.1; // half the length of a paddle
export const GAP = 0.04; // from a wall's line to the face of its paddle
export const START = 0.55, FASTER = 1.06, MAX_SPEED = 1.5; // table widths a second; a paddle hit makes the ball this much faster
export const MIN_SHARE = 0.2; // each way keeps this share of the speed, so the ball never runs along a wall
export const SERVE_WAIT = 1; // seconds the ball waits in the middle
const SERVE_UP = 0.04; // every serve of a round is this much faster than the one before
const STEER = Math.PI / 3; // the very end of a paddle sends the ball off at this angle

// A wall with no player is solid, and so is the wall of a player with no lives left.
export function newRound(players, lives = 3) {
  return {
    t: 0, lives: Array(players).fill(lives), outAt: Array(players).fill(0), pads: Array(players).fill(0.5),
    ball: { x: 0.5, y: 0.5, vx: 0, vy: 0 }, speed: 0, wait: SERVE_WAIT, serves: 0,
  };
}

// A phone's touchpad: one number from 0 to 1 along the player's own wall, from the top or from the left.
// The paddle is there at once: it is only ever tested where the ball crosses its line, so it cannot jump the ball.
export function slide(s, who, v) {
  if (s.pads[who] === undefined || !Number.isFinite(v)) return false;
  s.pads[who] = PAD + Math.min(1, Math.max(0, v)) * (1 - PAD * 2);
  return true;
}

// Never almost straight along a wall: the weaker way is lifted to its share and the speed stays what it was.
function keepAngle(s) {
  const b = s.ball, least = s.speed * MIN_SHARE, most = Math.sqrt(s.speed ** 2 - least ** 2);
  for (const [lo, hi] of [['vx', 'vy'], ['vy', 'vx']]) {
    if (Math.abs(b[lo]) >= least) continue;
    b[lo] = b[lo] < 0 ? -least : least;
    b[hi] = b[hi] < 0 ? -most : most;
  }
}

// The ball sets off from the middle toward one of the players still in, a little to one side.
function serve(s, rnd) {
  const live = s.lives.flatMap((n, w) => (n > 0 ? [w] : []));
  if (!live.length) return;
  const w = live[Math.floor(rnd() * live.length)], turn = (rnd() * 2 - 1) * 0.7, way = w === 1 || w === 2 ? 1 : -1;
  s.speed = Math.min(MAX_SPEED, START + s.serves++ * SERVE_UP);
  const to = Math.cos(turn) * s.speed * way, along = Math.sin(turn) * s.speed;
  Object.assign(s.ball, w < 2 ? { vx: to, vy: along } : { vx: along, vy: to });
  keepAngle(s);
}

function move(s, dt, out) {
  const b = s.ball, was = { x: b.x, y: b.y };
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  for (let w = 0; w < 4; w++) {
    const [n, a, vn, va] = w < 2 ? ['x', 'y', 'vx', 'vy'] : ['y', 'x', 'vy', 'vx']; // n: the way to this wall; a: along it
    const far = w === 1 || w === 2, way = far ? 1 : -1; // the right and the bottom wall are at 1
    const d = far ? 1 - b[n] : b[n]; // from the ball's middle to the wall's line
    if (b[vn] * way <= 0) continue; // it is going away from this wall
    if (!(s.lives[w] > 0)) { // solid
      if (d < BALL) { b[n] = far ? 1 - BALL : BALL; b[vn] = -b[vn]; out.wall = true; }
      continue;
    }
    const reach = GAP + BALL, before = far ? 1 - was[n] : was[n];
    const off = (b[a] - s.pads[w]) / (PAD + BALL); // where it meets the paddle: -1 and 1 are the paddle's ends
    if (before >= reach && d < reach && Math.abs(off) <= 1) {
      s.speed = Math.min(MAX_SPEED, s.speed * FASTER);
      b[n] = far ? 1 - reach : reach;
      b[vn] = -way * Math.cos(off * STEER) * s.speed; // the middle sends it straight back, the ends at a sharp angle
      b[va] = Math.sin(off * STEER) * s.speed;
      keepAngle(s);
      out.hit = true;
    } else if (d < -BALL) { // past the wall, behind the paddle
      s.lives[w]--;
      if (!s.lives[w]) s.outAt[w] = s.t;
      out.lost = w;
      Object.assign(b, { x: 0.5, y: 0.5, vx: 0, vy: 0 });
      s.wait = SERVE_WAIT;
      return;
    }
  }
}

// One step. Returns { hit: a paddle met the ball, wall: a solid wall did, lost: who let it through or -1,
// served: the ball set off }.
export function step(s, dt, rnd = Math.random) {
  const out = { hit: false, wall: false, lost: -1, served: false };
  s.t += dt;
  if (s.wait > 0) {
    s.wait -= dt;
    if (s.wait <= 0) { serve(s, rnd); out.served = true; }
    return out;
  }
  // Short sub-steps: the ball never moves more than half its radius at once, so it cannot jump a paddle or a wall.
  const parts = Math.max(1, Math.ceil((s.speed * dt) / (BALL / 2)));
  for (let k = 0; k < parts && out.lost < 0; k++) move(s, dt / parts, out);
  return out;
}

// A round is over when one player is left, or when its time is up.
export const over = (s, limit) => s.lives.filter((n) => n > 0).length < 2 || s.t >= limit;

// The order of a round as groups of players, best first: those still in by their lives, then the others, the
// last one out first.
export const order = (s) => rankBy(s.lives.map((n, w) => [w, n > 0 ? 1e6 + n : s.outAt[w]]));
