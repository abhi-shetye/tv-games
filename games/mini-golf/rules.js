// Mini Golf: everyone putts at once, each with their own ball, on one hole after another. Pull back and let go
// to putt; a ball may be hit only when it is still. The balls knock each other. A ball that rolls slowly over
// the cup drops. The fewest strokes over all the holes wins.
// A hole is 16 wide and 9 high (games/mini-golf/holes.js). No DOM and no timers, so Node can test it (test/v9-k.test.js).
import { apart, outOf } from '../../kit/field.js';
import { rankBy } from '../../kit/rules.js';
import { HOLES } from './holes.js';

export const W = 16, H = 9; // the floor, in units
export const BALL = 0.3, CUP = 0.42; // radii, units
const CATCH = 0.36; // units: a ball whose middle is this near the middle of the cup is over it
const DROP = 4.5; // units a second: a ball over the cup drops when it is slower than this
const MAX_SHOT = 12; // units a second: a ball's speed after a full pull
const MIN_PULL = 0.1; // a pull shorter than this (1 is a full pull) is no putt
const FRICTION = 5; // units a second that the floor takes off a ball's speed, each second
const SAND = 4; // sand slows a ball this many times as fast as the floor
const WALL_BOUNCE = 0.7, BALL_BOUNCE = 0.9, BUMPER_BOUNCE = 1; // the share of its speed a ball keeps off each
export const EXTRA = 3, LEAST = 6; // a ball not in the cup when the time is up counts its strokes plus 3, and never under 6
const REST = 3; // seconds between two holes
// The tee: where the balls stand, as steps from the tee's middle. The first player has the first spot.
export const SPOTS = [[-0.31, -0.35], [0.31, 0], [-0.31, 0.35], [0.31, -0.7], [-0.31, -1.05], [0.31, 0.7], [-0.31, 1.05], [0.31, 1.4]];

// Put every ball on the tee of hole k (from 0).
function tee(s, k) {
  const [tx, ty] = s.holes[k].tee;
  Object.assign(s, { hole: k, t: 0, stage: 'putt' });
  s.balls = s.total.map((_, who) => ({ x: tx + SPOTS[who % SPOTS.length][0], y: ty + SPOTS[who % SPOTS.length][1], r: BALL, vx: 0, vy: 0, in: false, strokes: 0 }));
}

// holes: the course. limit: seconds for one hole.
// s.stage is 'putt' (a hole is on), 'rest' (the hole is done; the next comes in a moment) or 'over'.
export function newGame(players, { holes = HOLES, limit = 45 } = {}) {
  const zero = () => Array(players).fill(0);
  const s = { holes, limit, rest: 0, total: zero(), last: zero(), aces: zero(), missed: zero() }; // last: what each took on the hole just done
  tee(s, 0);
  return s;
}

// Where the gate of a hole is at time t: [x0, y0, x1, y1], or null when the hole has none.
export function gateOf(hole, t) {
  if (!hole.gate) return null;
  const { box: [x0, y0, x1, y1], move: [dx, dy], every } = hole.gate, k = 0.5 - 0.5 * Math.cos((t / every) * Math.PI * 2);
  return [x0 + dx * k, y0 + dy * k, x1 + dx * k, y1 + dy * k];
}

// May this player putt now? Only on a hole that is on, with a ball that lies still outside the cup.
export function canPutt(s, who) {
  const b = s.balls[who];
  return s.stage === 'putt' && !!b && !b.in && b.vx === 0 && b.vy === 0;
}

// A putt: (dx, dy) is the way the ball goes; its length, up to 1, is how hard. False when it may not be.
export function putt(s, who, dx, dy) {
  if (!canPutt(s, who) || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
  const len = Math.hypot(dx, dy), b = s.balls[who];
  if (len < MIN_PULL) return false;
  b.vx = (dx / len) * Math.min(1, len) * MAX_SHOT;
  b.vy = (dy / len) * Math.min(1, len) * MAX_SHOT;
  b.strokes++;
  return true;
}

// A player's strokes so far, the hole that is on included.
export const strokesOf = (s, who) => s.total[who] + (s.stage === 'putt' ? s.balls[who].strokes : 0);

// The final order: the fewest strokes first, equal strokes together.
export const order = (s) => rankBy(s.total.map((strokes, who) => [who, -strokes]));

// A ball against a wall: out of it, and its speed into the wall turns round.
function offWall(b, rect) {
  const px = b.x, py = b.y;
  if (!outOf(b, rect)) return;
  const nx = b.x - px, ny = b.y - py, d = Math.hypot(nx, ny);
  const into = d ? (b.vx * nx + b.vy * ny) / d : 0;
  if (into < 0) { b.vx -= (1 + WALL_BOUNCE) * into * nx / d; b.vy -= (1 + WALL_BOUNCE) * into * ny / d; }
}

// A ball against a round thing at (x, y): out of it, and its speed into it turns round. True when it bounced.
function offRound(b, x, y, min, bounce) {
  const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
  if (d >= min || d === 0) return false;
  const nx = dx / d, ny = dy / d, into = b.vx * nx + b.vy * ny;
  b.x = x + nx * min; b.y = y + ny * min;
  if (into >= 0) return false;
  b.vx -= (1 + bounce) * into * nx; b.vy -= (1 + bounce) * into * ny;
  return true;
}

// Two balls that touch move apart and share their speed along the line between them. True when they knocked.
function meet(a, b) {
  if (!apart(a, b)) return false;
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return false;
  const push = (1 + BALL_BOUNCE) * closing / 2;
  a.vx += push * nx; a.vy += push * ny;
  b.vx -= push * nx; b.vy -= push * ny;
  return true;
}

// The hole is done: count it for everyone.
function count(s) {
  s.last = s.balls.map((b) => (b.in ? b.strokes : Math.max(b.strokes + EXTRA, LEAST)));
  s.balls.forEach((b, who) => {
    s.total[who] += s.last[who];
    if (!b.in) s.missed[who]++; else if (b.strokes === 1) s.aces[who]++;
  });
  if (s.hole + 1 < s.holes.length) Object.assign(s, { stage: 'rest', rest: REST }); else s.stage = 'over';
}

// One step. away: [true for a player whose phone is gone, ...]; the others do not wait for such a ball.
// Returns { clack: something was knocked, dropped: [who, ...] went into the cup, holed: the hole ended with this
// step, teed: the next hole began with this step, over: the last hole is done }.
export function step(s, dt, away = []) {
  const out = { clack: false, dropped: [], holed: false, teed: false, over: s.stage === 'over' };
  if (s.stage === 'over') return out;
  if (s.stage === 'rest') {
    s.rest -= dt;
    if (s.rest <= 0) { tee(s, s.hole + 1); out.teed = true; }
    return out;
  }
  s.t += dt;
  const hole = s.holes[s.hole], gate = gateOf(hole, s.t), walls = gate ? [...(hole.walls ?? []), gate] : hole.walls ?? [];
  for (let half = 0; half < 2; half++) { // two small steps, so a fast ball cannot jump through a wall or over a ball
    const h = dt / 2;
    for (const b of s.balls) {
      if (b.in) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed) {
        const inSand = (hole.sand ?? []).some(([x0, y0, x1, y1]) => b.x > x0 && b.x < x1 && b.y > y0 && b.y < y1);
        const slower = Math.max(0, speed - FRICTION * (inSand ? SAND : 1) * h);
        b.vx *= slower / speed; b.vy *= slower / speed;
        b.x += b.vx * h; b.y += b.vy * h;
      }
    }
    // A ball that has not been hit yet stands on the tee out of everyone's way: nothing knocks it, and it blocks nobody.
    const live = s.balls.filter((b) => !b.in && b.strokes > 0);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (meet(live[i], live[j])) out.clack = true;
    for (const b of s.balls) { // the walls come last, so they have the last word: no ball is ever knocked through one
      if (b.in) continue;
      for (const rect of walls) offWall(b, rect); // also for a ball at rest: the gate pushes it along
      for (const [x, y, r] of hole.bumpers ?? []) if (offRound(b, x, y, r + b.r, BUMPER_BOUNCE)) out.clack = true;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * WALL_BOUNCE; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * WALL_BOUNCE; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * WALL_BOUNCE; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * WALL_BOUNCE; }
    }
    s.balls.forEach((b, who) => {
      if (b.in || Math.hypot(b.x - hole.cup[0], b.y - hole.cup[1]) >= CATCH || Math.hypot(b.vx, b.vy) >= DROP) return;
      Object.assign(b, { in: true, vx: 0, vy: 0 });
      out.dropped.push(who);
    });
  }
  if (s.t >= s.limit || !s.balls.some((b, who) => !b.in && !away[who])) {
    count(s);
    out.holed = true;
    out.over = s.stage === 'over';
  }
  return out;
}
