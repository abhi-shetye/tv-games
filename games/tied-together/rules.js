// Tied Together: discs on a round island, tied two and two by a stretchy rope. The rope pulls its two discs
// together when it is long, and sweeps along any other disc it touches. A disc that leaves the island is out and
// its rope is gone; the last pair with a disc on the island wins. Later the island shrinks.
// Distances are in island radii: the island starts with radius 1 and its middle is (0, 0). Players 0 and 1 are a
// pair, 2 and 3, and so on. No DOM and no timers, so Node can test it (test/v9-f.test.js).
import { body, steer, walk, apart } from '../../kit/field.js';

export const BODY = 0.09; // radius of a disc, radii
export const ROPE = 0.02; // half the thickness of a rope, radii
export const SLACK = 0.3; // the longest rope that does not pull, radii
export const HOLD = 40, SHRINK = 25; // seconds before the island starts to shrink, then seconds until it is gone
const SPEED = 1.08, SNAP = 2.6; // top speed in radii a second, and how fast a disc follows its stick: it slides, as in Bumper Arena
const BOUNCE = 1.3; // above 1, two discs that bump come away a little faster
const PULL = 7; // how hard a rope pulls: speed a second, for each radius that it is longer than SLACK
const SWEEP = 0.3; // how a disc comes off a rope: 0 is carried along, 1 is thrown back as hard as it came
const START = 0.62; // how far from the middle the discs start, radii

// A new round of n players. The pairs start round the island, the two of a pair side by side with a slack rope.
export function newRound(n, hold = HOLD, shrink = SHRINK, rnd = Math.random) {
  const turn = rnd() * Math.PI * 2, pairs = Math.ceil(n / 2), half = Math.asin(SLACK / 2 / START);
  const discs = Array.from({ length: n }, (_, who) => {
    const a = turn + ((who >> 1) / pairs) * Math.PI * 2 + (who % 2 ? half : -half);
    return body(Math.cos(a) * START, Math.sin(a) * START, BODY, { alive: true, outAt: null });
  });
  return { t: 0, radius: 1, hold, shrink, discs };
}

// The player a player is tied to, or -1 for a player without one (an odd number of players).
export const mateOf = (s, who) => (s.discs[who ^ 1] ? who ^ 1 : -1);

// The stick of a disc: x and y from -1 to 1. False for anything that is not two numbers, and for no such player.
export const drive = (s, who, x, y) => steer(s.discs[who], x, y);

// One step. Returns { bumped: discs met, or a rope met a disc; fell: the players who left the island }.
export function step(s, dt) {
  s.t += dt;
  s.radius = s.t < s.hold ? 1 : Math.max(0, 1 - (s.t - s.hold) / s.shrink);
  const out = { bumped: false, fell: [] }, live = s.discs.filter((d) => d.alive);
  for (const d of s.discs) {
    if (d.alive) walk(d, dt, SPEED, SNAP);
    else { d.x += d.vx * dt; d.y += d.vy * dt; } // a disc that is out slides on, off the edge
  }
  for (let i = 0; i + 1 < s.discs.length; i += 2) { // the ropes
    const a = s.discs[i], b = s.discs[i + 1], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (!a.alive || !b.alive || len === 0) continue;
    if (len > SLACK) { // too long: it pulls its two discs together
      const k = (PULL * (len - SLACK) * dt) / len;
      a.vx += dx * k; a.vy += dy * k;
      b.vx -= dx * k; b.vy -= dy * k;
    }
    for (const c of live) { // any other disc on the rope is moved off it, and takes the rope's speed
      const t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / (len * len); // where along the rope: 0 at one disc, 1 at the other
      if (c === a || c === b || t <= 0 || t >= 1) continue;
      let nx = c.x - (a.x + dx * t), ny = c.y - (a.y + dy * t);
      const d = Math.hypot(nx, ny), over = BODY + ROPE - d;
      if (over <= 0 || d === 0) continue;
      nx /= d; ny /= d;
      const ends = [[a, 1 - t], [b, t]], weight = 1 + (1 - t) ** 2 + t ** 2; // the two ends take the push by their share, so nothing is won or lost
      c.x += (nx * over) / weight; c.y += (ny * over) / weight;
      for (const [end, share] of ends) { end.x -= (nx * over * share) / weight; end.y -= (ny * over * share) / weight; }
      const closing = (c.vx - a.vx * (1 - t) - b.vx * t) * nx + (c.vy - a.vy * (1 - t) - b.vy * t) * ny;
      if (closing >= 0) continue;
      const kick = (-closing * (1 + SWEEP)) / weight;
      c.vx += nx * kick; c.vy += ny * kick;
      for (const [end, share] of ends) { end.vx -= nx * kick * share; end.vy -= ny * kick * share; }
      out.bumped = true;
    }
  }
  for (let i = 0; i < live.length; i++) { // two discs that meet bump
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (!apart(a, b)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (closing >= 0) continue;
      const kick = Math.max(0.1, (-closing * (1 + BOUNCE)) / 2);
      a.vx -= nx * kick; a.vy -= ny * kick;
      b.vx += nx * kick; b.vy += ny * kick;
      out.bumped = true;
    }
  }
  s.discs.forEach((d, who) => {
    if (!d.alive || Math.hypot(d.x, d.y) <= s.radius) return;
    d.alive = false;
    d.outAt = s.t;
    out.fell.push(who);
  });
  return out;
}

// The order of the round as groups of players, or null while two pairs or more have a disc on the island.
// A pair's place is the moment its last disc left: the later, the better, and both of the pair share it.
// Pairs that went in the same step share a place.
export function order(s) {
  const pairs = [];
  s.discs.forEach((d, who) => {
    const pair = (pairs[who >> 1] ??= { who: [], left: 0 });
    pair.who.push(who);
    pair.left = Math.max(pair.left, d.alive ? Infinity : d.outAt);
  });
  if (pairs.filter((pair) => pair.left === Infinity).length > 1) return null;
  const groups = [];
  let last = null;
  for (const pair of pairs.sort((a, b) => (a.left === b.left ? 0 : a.left > b.left ? -1 : 1))) {
    if (pair.left === last) groups[groups.length - 1].push(...pair.who);
    else groups.push([...pair.who]);
    last = pair.left;
  }
  return groups;
}
