// Sheep Dog: a meadow with a flock in the middle, and a dog and a pen for every player. Sheep run from a dog,
// keep loosely together and settle in a pen. When the time is up, the pen with most sheep wins.
// The field is 16 by 9 units. No DOM and no timers, so Node can test it (test/v9-j.test.js).
import { body, steer, walk, keepIn, apart, outOf } from '../../kit/field.js';

export const W = 16, H = 9; // the field, units
export const DOG = 0.36, SHEEP = 0.2; // radii, units
export const PEN_W = 3, PEN_D = 1.5; // a pen: units along the edge of the field, and units deep
export const FENCE = 0.12; // how thick a fence is, units
export const FEAR = 2.2; // a sheep runs from a dog nearer than this, units
export const BARK_REACH = 2.8, BARK_WAIT = 3, BARK_TIME = 0.8; // a bark: how far it carries (units), seconds until the next one, seconds the sheep bolt
const BARK_BOOST = 2; // how many times faster a sheep runs while it bolts
const DOG_SPEED = 4.5, SHEEP_SPEED = 3; // units a second
const SHEEP_SNAP = 8; // how fast a sheep's speed follows its mind (see walk in kit/field.js)
const HERD = 2.5; // a sheep keeps with the flock-mates nearer than this, units
const TOGETHER = 0.2; // the pull toward those mates while it runs, for each unit it is away from their middle (a dog's push is 0 to 1)
const LOOSE = 1.2, GRAZE = 0.25; // a stray further than this from its mates (units) wanders back, at this share of full speed
const SHY = 0.7, SHY_PUSH = 1.2; // a loose sheep keeps this far from the edge and the fences (units); the push at the wall itself (a dog's is 0 to 1)
const EACH = 6, FEWEST = 14, MOST = 30; // sheep for each player, and the limits of the flock
const LIMIT = 90, QUICK_LIMIT = 8; // seconds

export const flockOf = (players) => Math.min(MOST, Math.max(FEWEST, EACH * players));

// The pens: players 0, 2 and 4 along the top edge and 1, 3 and 5 along the bottom, evenly spread. The back of a
// pen is the edge of the field, its two fences are walls [x0, y0, x1, y1], and its mouth faces the middle.
export function pensFor(players) {
  return Array.from({ length: players }, (_, who) => {
    const top = who % 2 === 0, row = top ? Math.ceil(players / 2) : Math.floor(players / 2);
    const cx = (W * ((who >> 1) + 0.5)) / row, x0 = cx - PEN_W / 2, x1 = cx + PEN_W / 2, y0 = top ? 0 : H - PEN_D, y1 = top ? PEN_D : H;
    return { x0, y0, x1, y1, top, fences: [x0, x1].map((x) => [x - FENCE / 2, y0, x + FENCE / 2, y1]) };
  });
}

// The pen a spot is in: the number of its player, or -1.
export const penAt = (s, x, y) => s.pens.findIndex((p) => x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1);

// Every dog starts in its own pen, and the flock in a long patch across the middle, out of every dog's reach.
export function newRound(players, quick = false, rnd = Math.random) {
  const pens = pensFor(players);
  const sheep = Array.from({ length: flockOf(players) }, () => {
    const a = rnd() * Math.PI * 2, far = Math.sqrt(rnd());
    return body(W / 2 + Math.cos(a) * far * 4.2, H / 2 + Math.sin(a) * far, SHEEP, { a: rnd() * Math.PI * 2, rush: 0, pen: -1 });
  });
  for (let pass = 0; pass < 10; pass++) pairs(sheep, apart); // no sheep starts on top of another
  return {
    t: 0, limit: quick ? QUICK_LIMIT : LIMIT, pens, sheep, count: pens.map(() => 0),
    dogs: pens.map((p) => body((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, DOG, { barkedAt: -99 })),
  };
}

function pairs(list, fn) {
  for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) fn(list[i], list[k]);
}

// The stick of a dog: x and y from -1 to 1. False for anything else.
export const drive = (s, who, x, y) => steer(s.dogs[who], x, y);

// A bark: the sheep near the dog bolt straight away from it. False when there is no such dog or it barked too lately.
export function bark(s, who) {
  const d = s.dogs[who];
  if (!d || s.t - d.barkedAt < BARK_WAIT) return false;
  d.barkedAt = s.t;
  for (const sh of s.sheep) {
    const dx = sh.x - d.x, dy = sh.y - d.y, far = Math.hypot(dx, dy) || 1e-6;
    if (far > BARK_REACH) continue;
    sh.rush = BARK_TIME;
    steer(sh, dx / far, dy / far);
  }
  return true;
}

// A loose sheep keeps off the edge of the field and off the fences, so a dog can always get behind it and no
// sheep is stuck in a corner. Returns the push [x, y].
function shy(s, sh) {
  let x = 0, y = 0;
  const push = (dx, dy) => {
    const far = Math.hypot(dx, dy);
    if (far <= 0 || far >= SHY) return;
    x += (dx / far) * (1 - far / SHY) * SHY_PUSH; y += (dy / far) * (1 - far / SHY) * SHY_PUSH;
  };
  push(sh.x, 0); push(sh.x - W, 0); push(0, sh.y); push(0, sh.y - H);
  for (const pen of s.pens) for (const [x0, y0, x1, y1] of pen.fences) push(sh.x - Math.max(x0, Math.min(sh.x, x1)), sh.y - Math.max(y0, Math.min(sh.y, y1)));
  return [x, y];
}

// Where one sheep wants to go: away from every dog that is near, and a little toward its flock-mates.
function mind(s, sh) {
  let fx = 0, fy = 0, fear = 0;
  for (const d of s.dogs) {
    const dx = sh.x - d.x, dy = sh.y - d.y, far = Math.hypot(dx, dy) || 1e-6;
    if (far >= FEAR) continue;
    const k = 1 - far / FEAR; // the nearer the dog, the harder it runs
    fx += (dx / far) * k; fy += (dy / far) * k; fear = Math.max(fear, k);
  }
  let mx = 0, my = 0, mates = 0; // the mates nearby: loose sheep keep with loose sheep, penned with the ones in their pen
  for (const o of s.sheep) if (o !== sh && o.pen === sh.pen && Math.hypot(o.x - sh.x, o.y - sh.y) < HERD) { mx += o.x; my += o.y; mates++; }
  const tx = mates ? mx / mates - sh.x : 0, ty = mates ? my / mates - sh.y : 0, away = Math.hypot(tx, ty);
  const [wx, wy] = sh.pen < 0 ? shy(s, sh) : [0, 0];
  if (fear) {
    fx += tx * TOGETHER + wx; fy += ty * TOGETHER + wy;
    const len = Math.hypot(fx, fy) || 1, pace = sh.rush > 0 ? 1 : 0.5 + 0.5 * fear;
    steer(sh, (fx / len) * pace, (fy / len) * pace);
  } else if (sh.rush > 0) return; // still bolting from a bark: straight on
  else if (sh.pen < 0 && away > LOOSE) steer(sh, wx + (tx / away) * GRAZE, wy + (ty / away) * GRAZE); // a stray wanders back to the flock
  else steer(sh, wx, wy); // it grazes; in a pen it has settled
}

// One step. Returns { done }: true when the time is up. s.count has the sheep in each player's pen.
export function step(s, dt) {
  s.t += dt;
  for (const d of s.dogs) walk(d, dt, DOG_SPEED);
  pairs(s.dogs, apart);
  for (const sh of s.sheep) {
    mind(s, sh);
    walk(sh, dt, SHEEP_SPEED * (sh.rush > 0 ? BARK_BOOST : 1), SHEEP_SNAP);
    sh.rush = Math.max(0, sh.rush - dt);
    if (Math.hypot(sh.vx, sh.vy) > 0.4) sh.a = Math.atan2(sh.vy, sh.vx); // it looks the way it runs
  }
  pairs(s.sheep, apart);
  for (const d of s.dogs) for (const sh of s.sheep) apart(d, sh, 0); // a dog shoulders a sheep out of its way
  for (const b of [...s.dogs, ...s.sheep]) {
    keepIn(b, 0, 0, W, H);
    for (const pen of s.pens) for (const fence of pen.fences) outOf(b, fence);
  }
  s.count.fill(0);
  for (const sh of s.sheep) { sh.pen = penAt(s, sh.x, sh.y); if (sh.pen >= 0) s.count[sh.pen]++; }
  return { done: s.t >= s.limit };
}

// The order of the round: groups of players, most sheep first; equal pens share a place.
export const order = (s) => [...new Set(s.count)].sort((a, b) => b - a).map((c) => s.count.flatMap((k, who) => (k === c ? [who] : [])));
