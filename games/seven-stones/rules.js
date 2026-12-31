// Seven Stones (Lagori): each round one team builds the pile of seven stones in the ring and the other team
// defends it with one ball. A hit puts a builder out for the round. Seven stones win it for the builders; no
// builders left, or the time gone, wins it for the defenders.
// The field is 16 by 9 units with the ring in the middle and a guard line round it. Players are positions 0..n-1.
// No DOM and no timers, so Node can test it (test/v9-c.test.js).
import { body, steer as stick, walk, keepIn, apart, touching } from '../../kit/field.js';
import { edgeOf } from '../../kit/teams.js';

export const W = 16, H = 9; // units: the field
export const CX = W / 2, CY = H / 2; // units: the middle of the ring
export const RING = 1.1; // units: the radius of the ring round the pile
export const GUARD = 3; // units: the radius of the guard line round the ring; the defenders stay outside it
export const STONES = 7;
export const BALL = 0.22; // units: the ball's radius
export const LIMIT = 60; // seconds: a round lasts this long at most
export const HOLD = 4; // seconds: a ball held this long leaves the hand by itself, so a defender cannot just stand and aim
const PACE = 1; // stones a second when a whole team of builders stands in the ring
const SPEED = 4.5; // units a second: a player's walk
const THROW = 10; // units a second: a thrown ball
const BOUNCE = 0.45; // the share of its speed that the ball keeps off a wall
const STOP = 0.5; // the share of its speed that the ball keeps when it hits a builder: it rolls on, away from the ring
const DRAG = 2.2; // a second: how fast the dead ball slows down on the floor
const REACH = 0.05; // units: the ball is picked up from this far off

export const radiusFor = (n) => (n <= 4 ? 0.42 : n <= 8 ? 0.36 : 0.3); // units: a player's piece, bigger when few play
export const builderOf = (round) => (round - 1) % 2; // the side that builds: Cream first, then in turn

// sides: one 0 or 1 for each player. builders: the side that builds. Each team starts in a row at its own end;
// the ball lies in front of the defenders. The smaller team is a little quicker (edgeOf), at walking and at
// building, and the pile grows a little slower against it.
export function newRound(sides, builders, limit = LIMIT) {
  const r = radiusFor(sides.length), seen = [0, 0], size = [0, 1].map((side) => sides.filter((x) => x === side).length);
  const players = sides.map((side) => body(side ? W - 1.5 : 1.5, (H * ++seen[side]) / (size[side] + 1), r,
    { side, builds: side === builders, out: false, a: side ? Math.PI : 0, speed: SPEED * edgeOf(sides, side) }));
  // live: thrown, and it has hit nothing yet. by: who threw it. held: the defender who holds it, or -1.
  const ball = { x: builders ? 4 : W - 4, y: CY, r: BALL, vx: 0, vy: 0, live: false, by: -1, held: -1, since: 0 };
  const pace = (PACE / size[builders]) * (edgeOf(sides, builders) / edgeOf(sides, 1 - builders)); // stones a second for each builder in the ring
  return { t: 0, limit, sides, builders, players, ball, stones: 0, pace };
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const steer = (s, who, x, y) => stick(s.players[who], x, y);

export const inRing = (p) => Math.hypot(p.x - CX, p.y - CY) < RING;

// The defender who holds the ball throws it the way they face. False for anyone else.
export function throwBall(s, who) {
  const p = s.players[who];
  if (!p || s.ball.held !== who) return false;
  Object.assign(s.ball, { x: p.x, y: p.y, vx: Math.cos(p.a) * THROW, vy: Math.sin(p.a) * THROW, live: true, by: who, held: -1 });
  return true;
}

// One step. Returns what happened: { out: a builder who was hit or -1, got: a defender who took the ball or -1,
// thrown: the ball left a hand by itself, bounced: the flying ball met a wall, laid: a new whole stone }.
export function step(s, dt) {
  s.t += dt;
  const ev = { out: -1, got: -1, thrown: false, bounced: false, laid: false }, P = s.players, b = s.ball;
  P.forEach((p, who) => {
    if (p.out) return;
    if (Math.hypot(p.sx, p.sy) > 0.15) p.a = Math.atan2(p.sy, p.sx);
    if (b.held === who) { p.vx = p.vy = 0; return; } // with the ball in hand a defender only turns
    walk(p, dt, p.speed);
  });
  // Team-mates do not stand on each other; builders and defenders slip past each other, so nobody can wall off the ring.
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (P[i].side === P[j].side && !P[i].out && !P[j].out) apart(P[i], P[j]);
  for (const p of P) {
    const d = Math.hypot(p.x - CX, p.y - CY);
    if (!p.builds && d < GUARD) { // inside the guard line is the builders' ground: a defender is moved out, so no throw is from close by
      const [nx, ny] = d > 0 ? [(p.x - CX) / d, (p.y - CY) / d] : [p.side ? 1 : -1, 0];
      p.x = CX + nx * GUARD; p.y = CY + ny * GUARD;
    }
    keepIn(p, 0, 0, W, H);
  }

  const before = Math.floor(s.stones + 1e-9);
  s.stones = Math.min(STONES, s.stones + P.filter((p) => p.builds && !p.out && inRing(p)).length * s.pace * dt);
  ev.laid = Math.floor(s.stones + 1e-9) > before;

  if (b.held >= 0) {
    b.x = P[b.held].x; b.y = P[b.held].y;
    if (s.t - b.since >= HOLD) ev.thrown = throwBall(s, b.held);
    return ev;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const offX = b.x < b.r || b.x > W - b.r, offY = b.y < b.r || b.y > H - b.r;
  if (offX || offY) { // off a wall: it comes back slower, and it is dead
    b.x = Math.max(b.r, Math.min(b.x, W - b.r));
    b.y = Math.max(b.r, Math.min(b.y, H - b.r));
    b.vx *= offX ? -BOUNCE : BOUNCE;
    b.vy *= offY ? -BOUNCE : BOUNCE;
    if (b.live) ev.bounced = true;
    b.live = false;
  }
  if (b.live) { // it flies over the defenders; the first builder it touches is out for the round, and the ball is dead
    const hit = P.findIndex((p) => p.builds && !p.out && touching(p, b));
    if (hit < 0) return ev;
    Object.assign(P[hit], { out: true, vx: 0, vy: 0 });
    ev.out = hit;
    b.live = false;
    b.vx *= STOP;
    b.vy *= STOP;
    return ev;
  }
  b.vx -= b.vx * Math.min(1, DRAG * dt);
  b.vy -= b.vy * Math.min(1, DRAG * dt);
  const d = Math.hypot(b.x - CX, b.y - CY);
  if (d < GUARD && Math.hypot(b.vx, b.vy) < 0.1) { // it has stopped where no defender may go: it rolls out over the guard line
    const [nx, ny] = d > 0 ? [(b.x - CX) / d, (b.y - CY) / d] : [s.builders ? -1 : 1, 0], roll = (GUARD + 0.3 - d) * DRAG; // with this drag it rolls just that far
    b.vx = nx * roll; b.vy = ny * roll;
  }
  let got = -1, near = Infinity; // the nearest defender who touches the dead ball picks it up
  P.forEach((p, who) => {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (!p.builds && d < near && touching(p, b, REACH)) { got = who; near = d; }
  });
  if (got >= 0) { Object.assign(b, { held: got, since: s.t, vx: 0, vy: 0 }); ev.got = got; }
  return ev;
}

// The builders who are still in the round.
export const builders = (s) => s.players.filter((p) => p.builds && !p.out).length;

// The order of the round as groups of players, or null while it is on: the builders first when the pile
// stands, the defenders first when no builder is left or the time is up.
export function over(s) {
  const built = s.stones >= STONES - 1e-9;
  if (!built && builders(s) && s.t < s.limit) return null;
  const all = s.players.map((_, who) => who), win = built ? s.builders : 1 - s.builders;
  return [all.filter((who) => s.sides[who] === win), all.filter((who) => s.sides[who] !== win)];
}
