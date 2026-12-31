// Holi: two teams throw colour balloons. A balloon bursts where it lands, turns the tiles there to its team's
// colour and slows the enemies it catches. The team with more tiles at the end wins.
// The floor is 16 by 9 units of half-unit tiles. Players are positions 0..n-1.
// No DOM and no timers, so Node can test it (test/v9-c.test.js).
import { body, steer as stick, walk, keepIn, apart } from '../../kit/field.js';
import { teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // units: the floor
export const TILE = 0.5; // units: one tile
export const COLS = W / TILE, ROWS = H / TILE;
export const MAX = 3; // balloons a player holds at most
export const SPLASH = 1.2; // units: the radius of a burst
export const FLIGHT = 0.45; // seconds a balloon is in the air
export const LIMIT = 90; // seconds: the game
export const REFILL = 1.5; // seconds for a new balloon
const AHEAD = 3.5; // units: how far in front of the thrower a balloon lands
const SLOW = 2; // seconds that a soaked enemy walks at half speed
const SPEED = 4.5; // units a second: a player's walk

export const radiusFor = (n) => (n <= 4 ? 0.42 : n <= 8 ? 0.36 : 0.3); // units: a player's piece, bigger when few play
const sizeOf = (sides, side) => sides.filter((x) => x === side).length;

// sides: one 0 or 1 for each player. Each team starts in a row at its own end. tiles: -1 bare, 0 cream, 1 red.
// The smaller team gets its balloons back sooner, so both teams throw as many a second however they are split.
export function newRound(sides, limit = LIMIT) {
  const r = radiusFor(sides.length), seen = [0, 0];
  const players = sides.map((side) => {
    const mine = sizeOf(sides, side), row = (H * ++seen[side]) / (mine + 1);
    const every = (REFILL * mine) / Math.max(mine, sides.length - mine);
    return body(side ? W - 1.5 : 1.5, row, r, { side, a: side ? Math.PI : 0, have: MAX, every, wait: every, slowTo: 0, soaked: 0 });
  });
  return { t: 0, limit, sides, players, balloons: [], tiles: Array(COLS * ROWS).fill(-1), count: [0, 0] };
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const steer = (s, who, x, y) => stick(s.players[who], x, y);

// A player throws a balloon the way they face. False when they have none.
export function lob(s, who) {
  const p = s.players[who];
  if (!p || p.have < 1) return false;
  p.have--;
  const x = Math.max(0, Math.min(p.x + Math.cos(p.a) * AHEAD, W)), y = Math.max(0, Math.min(p.y + Math.sin(p.a) * AHEAD, H));
  s.balloons.push({ fx: p.x, fy: p.y, x, y, at: s.t, by: who, side: p.side }); // from (fx, fy) to (x, y)
  return true;
}

// A balloon bursts: the tiles whose middle is in the splash change sides, and the enemies in it are soaked.
function burst(s, b) {
  for (let r = Math.max(0, Math.floor((b.y - SPLASH) / TILE)); r < Math.min(ROWS, (b.y + SPLASH) / TILE); r++) {
    for (let c = Math.max(0, Math.floor((b.x - SPLASH) / TILE)); c < Math.min(COLS, (b.x + SPLASH) / TILE); c++) {
      const k = r * COLS + c, was = s.tiles[k];
      if (was === b.side || Math.hypot((c + 0.5) * TILE - b.x, (r + 0.5) * TILE - b.y) > SPLASH) continue;
      if (was >= 0) s.count[was]--;
      s.tiles[k] = b.side;
      s.count[b.side]++;
    }
  }
  const hit = s.players.flatMap((p, who) => (p.side !== b.side && Math.hypot(p.x - b.x, p.y - b.y) < SPLASH + p.r ? [who] : []));
  for (const who of hit) s.players[who].slowTo = s.t + SLOW;
  s.players[b.by].soaked += hit.length;
  return { x: b.x, y: b.y, side: b.side, by: b.by, hit };
}

export const slow = (s, who) => s.t < s.players[who].slowTo;

// One step. Returns what happened: { burst: [{ x, y, side, by, hit: [who] }], refilled: [who] }.
export function step(s, dt) {
  s.t += dt;
  const ev = { burst: [], refilled: [] }, P = s.players;
  P.forEach((p, who) => {
    if (Math.hypot(p.sx, p.sy) > 0.15) p.a = Math.atan2(p.sy, p.sx);
    walk(p, dt, SPEED * (slow(s, who) ? 0.5 : 1));
    if (p.have >= MAX) { p.wait = p.every; return; }
    p.wait -= dt;
    if (p.wait > 0) return;
    p.have++;
    p.wait += p.every;
    ev.refilled.push(who);
  });
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) apart(P[i], P[j]);
  for (const p of P) keepIn(p, 0, 0, W, H);
  s.balloons = s.balloons.filter((b) => {
    if (s.t - b.at < FLIGHT) return true;
    ev.burst.push(burst(s, b));
    return false;
  });
  return ev;
}

// The order of the game as groups of players, or null while it is on: the team with more tiles, or a draw.
export const over = (s) => (s.t < s.limit ? null : teamOrder(s.players.map((_, who) => who), s.sides, s.count));
