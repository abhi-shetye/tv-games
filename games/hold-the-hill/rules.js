// Hold the Hill: three circles (the hills) on a walled floor. A team owns a hill while it has more players in it
// than the other team, and every owned hill gives its team a point a second. The players are discs that bump:
// speed carries, and the dash shoves. First to the target, or the higher score when the time is up.
// The field is 16 wide and 9 high. No DOM and no timers, so Node can test it (test/v9-d.test.js).
// The discs (drive, dash, bump) are also what Guard the King is played with.
import { body, steer, keepIn } from '../../kit/field.js';
import { teamOrder } from '../../kit/teams.js';

export const FLOOR = [0.4, 1.3, 15.6, 8.7]; // units: the floor inside the wall, as [x0, y0, x1, y1]
export const HILLS = [{ x: 3.6, y: 6.6, name: 'left' }, { x: 8, y: 3, name: 'top' }, { x: 12.4, y: 6.6, name: 'right' }]; // units: the middle of each hill
export const HILL = 1.3; // units: a hill's radius; a player is in it when their middle is
export const TARGET = 100; // points that win the match
export const LIMIT = 120; // seconds: then the higher score wins
const PUSH = 13, DRAG = 2.6; // the stick's force (units a second, each second) and the friction (a share of the speed lost each second): top speed is PUSH / DRAG, 5 units a second
const GRIP = 2; // a disc that steers has this many times the force and the friction, so it answers the stick twice as fast at the same top speed
const SLIDE = 0.5; // seconds after a bump or a dash without that grip: the disc slides as far as it always did
export const DASH_WAIT = 2.5; // seconds from one dash to the next
const DASH = 8; // units a second that a dash adds
const BOUNCE = 1.3; // above 1, a bump gives back a little more speed than went in
const MIN_KICK = 0.6; // units a second: the least that two discs that meet push each other away with
const MAX_WEIGHT = 2; // a player of the smaller team counts for at most this many

export const sizeOf = (players) => (players > 8 ? 0.45 : 0.52); // units: a player's radius, team band and all

// ---------- the discs ----------

// One step of a disc: the stick pushes it, friction slows it, and its speed carries. power: 1, or less for a slow disc.
export function drive(b, dt, power = 1) {
  b.loose = Math.max(0, (b.loose ?? 0) - dt);
  const grip = b.loose > 0 ? 1 : GRIP;
  b.vx += (b.sx * PUSH * power - b.vx * DRAG) * grip * dt;
  b.vy += (b.sy * PUSH * power - b.vy * DRAG) * grip * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}

// The dash of a disc at time t: a kick the way the stick points, or the way it moves when the stick is at rest.
// False when it cannot be: too soon after the last one, or no way to go.
export function dash(b, t) {
  if (!b || t - b.dashAt < DASH_WAIT) return false;
  const [dx, dy] = Math.hypot(b.sx, b.sy) < 0.2 ? [b.vx, b.vy] : [b.sx, b.sy], len = Math.hypot(dx, dy);
  if (len < 0.05) return false;
  b.vx += (dx / len) * DASH;
  b.vy += (dy / len) * DASH;
  b.dashAt = t;
  b.loose = SLIDE;
  return true;
}

// Two discs that overlap move apart, and bounce off each other if they were closing. Returns true when they bounced.
export function bump(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), over = a.r + b.r - dist;
  if (over <= 0 || dist === 0) return false;
  const nx = dx / dist, ny = dy / dist;
  a.x -= (nx * over) / 2; a.y -= (ny * over) / 2;
  b.x += (nx * over) / 2; b.y += (ny * over) / 2;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return false;
  const kick = Math.max(MIN_KICK, (-closing * (1 + BOUNCE)) / 2);
  a.vx -= nx * kick; a.vy -= ny * kick;
  b.vx += nx * kick; b.vy += ny * kick;
  a.loose = b.loose = SLIDE;
  return true;
}

// Every pair of these discs bumps. Returns the pairs that bounced, as [a, b] positions in the list.
export function bumpAll(discs) {
  const hits = [];
  for (let i = 0; i < discs.length; i++) for (let j = i + 1; j < discs.length; j++) if (bump(discs[i], discs[j])) hits.push([i, j]);
  return hits;
}

// Each team in a column at its own end of the floor: Cream left, Red right. Returns [x, y] for every player.
export function lineUp(sides, inset = 1) {
  const [x0, y0, x1, y1] = FLOOR, count = [0, 0], size = [0, 1].map((side) => sides.filter((x) => x === side).length);
  return sides.map((side) => [side ? x1 - inset : x0 + inset, y0 + ((count[side]++ + 0.5) * (y1 - y0)) / size[side]]);
}

// ---------- the match ----------

// sides: 0 or 1 for each player. A player of the smaller team counts for more, in a hill and in points, so that
// uneven teams are fair: one against two counts double.
export function newGame(sides, { target = TARGET, limit = LIMIT } = {}) {
  const r = sizeOf(sides.length), size = [0, 1].map((side) => sides.filter((x) => x === side).length), spots = lineUp(sides);
  return {
    sides, target, limit, t: 0, score: [0, 0], over: false,
    owner: HILLS.map(() => -1), // the side that owns each hill, or -1
    weight: [0, 1].map((side) => Math.min(MAX_WEIGHT, Math.max(1, size[1 - side] / size[side]))),
    men: sides.map((side, i) => body(spots[i][0], spots[i][1], r, { side, dashAt: -99, held: 0 })), // held: seconds in a hill that the player's team owned
  };
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const move = (s, who, x, y) => steer(s.men[who], x, y);
// A player's dash. False when it cannot be (see dash above), or when the match is over.
export const shove = (s, who) => !s.over && dash(s.men[who], s.t);
// The score as the screens show it: whole points.
export const points = (s) => s.score.map(Math.floor);

// One step. away(who) says whose phone is away: such a player stands still and counts in no hill.
// Returns { bumps: [[who, who], ...], took: [hill, ...] (the hills whose owner changed) }.
export function step(s, dt, away = () => false) {
  const ev = { bumps: [], took: [] };
  if (s.over) return ev;
  s.t += dt;
  for (const m of s.men) drive(m, dt);
  ev.bumps = bumpAll(s.men);
  for (const m of s.men) keepIn(m, ...FLOOR);
  HILLS.forEach((hill, k) => {
    const here = s.men.filter((m, who) => !away(who) && Math.hypot(m.x - hill.x, m.y - hill.y) < HILL), count = [0, 0];
    for (const m of here) count[m.side] += s.weight[m.side];
    const owner = count[0] > count[1] ? 0 : count[1] > count[0] ? 1 : -1;
    if (owner !== s.owner[k]) { s.owner[k] = owner; ev.took.push(k); }
    if (owner < 0) return;
    s.score[owner] += dt * s.weight[owner];
    for (const m of here) if (m.side === owner) m.held += dt;
  });
  if (Math.max(...s.score) >= s.target || s.t >= s.limit) s.over = true;
  return ev;
}

// The order of the match as groups of players: the team with more whole points, then the other; level is one group.
export const order = (s) => teamOrder(s.sides.map((_, i) => i), s.sides, points(s));
