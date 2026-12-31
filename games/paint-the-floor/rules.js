// Paint the Floor: everyone pushes a paint roller over a floor of small tiles. The tiles under your roller take your
// mark (in a team game your team's), also when they had another. Now and then a pickup lands: a wide roller,
// speed, or a bucket that splashes a big round patch. Whoever holds the most tiles when the time is up wins.
// The floor is 16 by 9 units of half-unit tiles. Players are positions 0..n-1.
// No DOM and no timers, so Node can test it (test/v9-i.test.js).
import { body, steer, walk, keepIn, apart, touching } from '../../kit/field.js';
import { rankBy } from '../../kit/rules.js';
import { teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // units: the floor
export const TILE = 0.5; // units: one tile
export const COLS = W / TILE, ROWS = H / TILE;
export const LIMIT = 60, LIMIT_QUICK = 8; // seconds: the game
const SPEED = 4.5; // units a second
export const FAST = 1.5; // how many times as quick a piece is with the speed pickup
export const ROLLER = 0.55; // units: how far a roller reaches from the middle of its piece
export const WIDE = 2; // how many times as far the wide roller reaches
export const UNEVEN = 3; // at most this many times as far for the smaller team's rollers
const LEVEL = 0.85; // the power of the teams' ratio that the smaller team's rollers get: under 1, as one wide roller wastes less on overlap than a few narrow ones
export const LAST = 5; // seconds a wide roller or speed lasts
export const SPLASH = 2.5; // units: the radius of a bucket's splash
export const FIRST = 4, EVERY = 8; // seconds: when the first pickup lands, and from one to the next
export const PICKUPS = ['wide', 'fast', 'bucket'];
export const PICKUP = 0.45; // units: the radius of a pickup on the floor
const DOWN = 3; // pickups that lie on the floor at once: the oldest goes when one more lands

export const radiusFor = (n) => (n <= 4 ? 0.42 : 0.36); // units: a player's piece, bigger when few play

// sides: null when it is everyone for themselves, else one 0 or 1 for each player. A mark is then a team (0 or 1),
// otherwise a player. tiles: the mark on each tile, -1 for bare. count: the tiles of each mark.
// Alone, everyone starts in a ring; a team starts in a row at its own end.
// How many times as far the rollers of a team of `mine` reach against a team of `theirs`: more for the smaller
// team, by nearly as much as it is outnumbered, so that both teams paint about as fast.
export const widerFor = (mine, theirs) => Math.min(UNEVEN, Math.max(1, theirs / mine) ** LEVEL);

export function newRound(n, sides = null, quick = false, rnd = Math.random) {
  const r = radiusFor(n), turn = rnd() * Math.PI * 2, seen = [0, 0];
  const size = (side) => sides.filter((x) => x === side).length;
  const b = Array.from({ length: n }, (_, who) => {
    const a = turn + (who / n) * Math.PI * 2, side = sides?.[who], mine = sides && size(side);
    const [x, y] = sides ? [side ? W - 1.5 : 1.5, (H * ++seen[side]) / (mine + 1)] : [W / 2 + Math.cos(a) * 6, H / 2 + Math.sin(a) * 3.2];
    // reach: of this piece's plain roller. wide, fast: seconds of that pickup still to go. got: pickups taken.
    return body(x, y, r, { reach: ROLLER * (sides ? widerFor(mine, n - mine) : 1), wide: 0, fast: 0, got: 0 });
  });
  return { t: 0, steps: 0, limit: quick ? LIMIT_QUICK : LIMIT, sides, b, tiles: Array(COLS * ROWS).fill(-1), count: Array(sides ? 2 : n).fill(0), down: [], nextAt: FIRST };
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const stick = (s, who, x, y) => steer(s.b[who], x, y);

export const markOf = (s, who) => (s.sides ? s.sides[who] : who);
export const reachOf = (b) => b.reach * (b.wide > 0 ? WIDE : 1);

// Every tile whose middle is within `reach` of (x, y) takes the mark.
function paint(s, mark, x, y, reach) {
  for (let r = Math.max(0, Math.floor((y - reach) / TILE)); r < Math.min(ROWS, (y + reach) / TILE); r++) {
    for (let c = Math.max(0, Math.floor((x - reach) / TILE)); c < Math.min(COLS, (x + reach) / TILE); c++) {
      const k = r * COLS + c, was = s.tiles[k];
      if (was === mark || Math.hypot((c + 0.5) * TILE - x, (r + 0.5) * TILE - y) > reach) continue;
      if (was >= 0) s.count[was]--;
      s.tiles[k] = mark;
      s.count[mark]++;
    }
  }
}

// One step. Returns { landed: the kind of pickup that landed just now or null, took: [[who, kind, x, y], ...],
// over: the time is up }.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  const ev = { landed: null, took: [], over: false }, n = s.b.length;
  for (const b of s.b) {
    b.wide = Math.max(0, b.wide - dt);
    b.fast = Math.max(0, b.fast - dt);
    walk(b, dt, SPEED * (b.fast > 0 ? FAST : 1));
  }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) apart(s.b[i], s.b[j]);
  for (const b of s.b) keepIn(b, 0, 0, W, H);

  if (s.t >= s.nextAt) {
    s.nextAt += EVERY;
    ev.landed = PICKUPS[Math.floor(rnd() * PICKUPS.length)];
    s.down.push({ x: 1.5 + rnd() * (W - 3), y: 1.5 + rnd() * (H - 3), r: PICKUP, kind: ev.landed });
    if (s.down.length > DOWN) s.down.shift();
  }
  s.down = s.down.filter((p) => {
    const who = s.b.findIndex((b) => touching(b, p));
    if (who < 0) return true;
    const b = s.b[who];
    b.got++;
    if (p.kind === 'bucket') paint(s, markOf(s, who), p.x, p.y, SPLASH); else b[p.kind] = LAST;
    ev.took.push([who, p.kind, p.x, p.y]);
    return false;
  });
  // The rollers. Where two overlap the later one counts, so the first to roll changes with every step.
  for (let k = 0; k < n; k++) {
    const who = (s.steps + k) % n, b = s.b[who];
    paint(s, markOf(s, who), b.x, b.y, reachOf(b));
  }
  s.steps++;
  ev.over = s.t >= s.limit;
  return ev;
}

// The order at the end, as groups of players, best first: most tiles wins, the same number shares the place.
// In a team game it is the team with more tiles, then the other; level is one group of everyone.
export function order(s) {
  const all = s.b.map((_, who) => who);
  return s.sides ? teamOrder(all, s.sides, s.count) : rankBy(all.map((who) => [who, s.count[who]]));
}
