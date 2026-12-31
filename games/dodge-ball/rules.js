// Dodge Ball: two teams, a middle line that nobody crosses, and a few balls. A thrown ball that hits an opponent
// puts them out. A player who is out goes behind the other team's back line, and still picks up and throws there.
// The field is 16 by 9 units; the Cream team (side 0) has the left half. Players are positions 0..n-1.
// No DOM and no timers, so Node can test it (test/v9-c.test.js).
import { body, steer as stick, walk, keepIn, apart, touching } from '../../kit/field.js';
import { edgeOf, teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // units: the field
export const MID = W / 2; // units: where the middle line is
export const BACK = 1.3; // units: the width of the strip behind each back line, where the players who are out stand
export const BALL = 0.22; // units: a ball's radius
export const LIMIT = 60; // seconds: a round lasts this long at most
export const HOLD = 5; // seconds: a ball held this long leaves the hand by itself, so nobody can sit on the balls
export const IDLE = 4; // seconds: a ball that lies still this long rolls toward the middle line, where both teams reach it
const SPEED = 4.5; // units a second: a player's walk
const THROW = 11; // units a second: a thrown ball
const BOUNCE = 0.45; // the share of its speed that a ball keeps off a wall
const STOP = 0.3; // the share of its speed that a ball keeps off a player
const DRAG = 2.2; // a second: how fast a dead ball slows down on the floor
const ROLL = 2.5; // units: how far an idle ball rolls toward the line, at most
const REACH = 0.05; // units: a ball is picked up from this far off

export const radiusFor = (n) => (n <= 4 ? 0.42 : n <= 8 ? 0.36 : 0.3); // units: a player's piece, bigger when few play
export const ballsFor = (n) => (n <= 6 ? 3 : n <= 9 ? 4 : 5);
const sizeOf = (sides, side) => sides.filter((x) => x === side).length;

// sides: one 0 or 1 for each player. Each team starts in a row at the back of its half; the balls lie on the line.
export function newRound(sides, limit = LIMIT) {
  const r = radiusFor(sides.length), count = ballsFor(sides.length), seen = [0, 0];
  const players = sides.map((side) => {
    const row = (H * ++seen[side]) / (sizeOf(sides, side) + 1);
    return body(side ? W - BACK - 1.2 : BACK + 1.2, row, r, { side, out: false, a: side ? Math.PI : 0, ball: -1, speed: SPEED * edgeOf(sides, side) });
  });
  // live: thrown, and it has hit nothing yet. side: the team that threw it. held: the player who holds it, or -1.
  const balls = Array.from({ length: count }, (_, k) => ({ x: MID, y: (H * (k + 1)) / (count + 1), r: BALL, vx: 0, vy: 0, live: false, side: -1, held: -1, since: 0, idle: 0 }));
  return { t: 0, limit, sides, players, balls };
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const steer = (s, who, x, y) => stick(s.players[who], x, y);

// Where a player may be, from x0 to x1: their own half, or when they are out the strip behind the other team.
export function zone(p) {
  if (p.out) return p.side ? [0, BACK] : [W - BACK, W];
  return p.side ? [MID, W - BACK] : [BACK, MID];
}

// A player throws the ball they hold, the way they face. False when they hold none.
export function throwBall(s, who) {
  const p = s.players[who];
  if (!p || p.ball < 0) return false;
  Object.assign(s.balls[p.ball], { x: p.x, y: p.y, vx: Math.cos(p.a) * THROW, vy: Math.sin(p.a) * THROW, live: true, side: p.side, held: -1, idle: 0 });
  p.ball = -1;
  return true;
}

function putOut(s, who) {
  const p = s.players[who];
  if (p.ball >= 0) { s.balls[p.ball].held = -1; p.ball = -1; } // the ball they held falls where they stood
  Object.assign(p, { out: true, x: p.side ? BACK / 2 : W - BACK / 2, vx: 0, vy: 0, a: p.side ? 0 : Math.PI }); // behind the other team, facing the court
}

// One step. Returns what happened: { out: [who], picked: [who], thrown: [who] (a ball that left a hand by
// itself), bounced: a flying ball met a wall }.
export function step(s, dt) {
  s.t += dt;
  const ev = { out: [], picked: [], thrown: [], bounced: false }, P = s.players;
  for (const p of P) {
    if (Math.hypot(p.sx, p.sy) > 0.15) p.a = Math.atan2(p.sy, p.sx);
    walk(p, dt, p.speed);
  }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (P[i].out === P[j].out) apart(P[i], P[j]);
  for (const p of P) keepIn(p, zone(p)[0], 0, zone(p)[1], H);

  s.balls.forEach((b, k) => {
    if (b.held >= 0) {
      const who = b.held;
      b.x = P[who].x; b.y = P[who].y;
      if (s.t - b.since >= HOLD && throwBall(s, who)) ev.thrown.push(who);
      return;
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
    if (b.live) { // it flies over its own team and over the players who are out
      const hit = P.findIndex((p) => !p.out && p.side !== b.side && touching(p, b));
      if (hit < 0) return;
      putOut(s, hit);
      ev.out.push(hit);
      b.live = false;
      b.vx *= -STOP;
      b.vy *= STOP;
      return;
    }
    b.vx -= b.vx * Math.min(1, DRAG * dt);
    b.vy -= b.vy * Math.min(1, DRAG * dt);
    if (Math.hypot(b.vx, b.vy) < 0.1) {
      b.vx = b.vy = 0;
      b.idle += dt;
      const far = MID - b.x;
      if (b.idle >= IDLE && Math.abs(far) > 0.05) { b.vx = Math.sign(far) * Math.min(Math.abs(far), ROLL) * DRAG; b.idle = 0; } // with this drag it rolls just that far
    } else b.idle = 0;
    let who = -1, near = Infinity; // the nearest free hand that touches it picks it up
    P.forEach((p, i) => {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (p.ball < 0 && d < near && touching(p, b, REACH)) { who = i; near = d; }
    });
    if (who < 0) return;
    Object.assign(b, { held: who, since: s.t, vx: 0, vy: 0, idle: 0 });
    P[who].ball = k;
    ev.picked.push(who);
  });
  return ev;
}

// The players of a side who are still in court.
export const left = (s, side) => s.players.filter((p) => p.side === side && !p.out).length;

// The order of the round as groups of players, or null while it is on. It ends when a side has nobody left in
// court, or at the time limit: then the side with the bigger share of its players left takes it (so that 3
// against 1 is fair), and equal shares share the round.
export function over(s) {
  const l = [left(s, 0), left(s, 1)];
  if (l[0] && l[1] && s.t < s.limit) return null;
  return teamOrder(s.players.map((_, who) => who), s.sides, [l[0] * sizeOf(s.sides, 1), l[1] * sizeOf(s.sides, 0)]);
}
