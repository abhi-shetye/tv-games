// Chalk Circuit rules: the track, the cars, the items and the cup. No DOM in here, so Node can test it.
import { shuffle, rankBy } from '../../kit/rules.js';
import { teamOrder } from '../../kit/teams.js';

export const BOX = { w: 1600, h: 840 }; // every track is drawn in this box; the TV scales the box to fit
export const LAPS = 3, RACES = 3, STEP = 1 / 60;
export const ITEMS = { spring: 'Spring', marbles: 'Marbles', cork: 'Cork bumper', magnet: 'Magnet' };

// Tuning. Distances are in box units, times in seconds. Real lag and a real TV will want these changed.
export const TUNE = {
  top: 230, // top speed on the road
  off: 0.45, // share of it left off the road
  corner: 0.82, // share of it left while turning hard
  slow: 0.3, // share of it left while braking
  acc: 200, drag: 260, brake: 520, // how fast speed climbs, falls by itself, and falls under the brake
  turn: 2.7, // radians a second at full lock
  ease: 12, // how fast the wheels follow the thumbs
  body: 20, // a car is a circle of this radius when cars meet
  bounce: 0.9,
  spring: 1.5, springX: 1.5, cork: 5, magnet: 2.5, magnetX: 1.25, skid: 1, skidX: 0.6, // item times and speed factors
  marbleLife: 20, dieBack: 4,
  grid: 3, close: 15, limit: 120, show: 5, // countdown, time for the rest after the winner, longest race, result time
  lost: 2, // seconds away from the road before a car is put back
};

const SPACING = 12; // box units between two samples of the centre line
const BACK = 6, AHEAD = 25; // samples searched behind and ahead of where a car was: progress can only move along the track
const NEAR = 2; // within this many half-widths of the centre line a car still makes progress

const turnTo = (d) => Math.atan2(Math.sin(d), Math.cos(d)); // an angle difference, between -pi and pi

// ---------- the track ----------

// def: { name, width, points: [[x, y], ...], dice: [fractions of a lap] }. The points are joined into a closed,
// smooth line (Catmull-Rom) and sampled every SPACING units. Sample 0 is the start line.
export function buildTrack(def) {
  const P = def.points, m = P.length, dense = [];
  for (let i = 0; i < m; i++) {
    const p0 = P[(i - 1 + m) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      dense.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t
        + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  const cum = [0];
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i], b = dense[(i + 1) % dense.length];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const len = cum[dense.length], n = Math.round(len / SPACING), step = len / n;
  const xs = [], ys = [], tx = [], ty = [];
  for (let j = 0, seg = 0; j < n; j++) {
    const at = j * step;
    while (cum[seg + 1] < at) seg++;
    const a = dense[seg], b = dense[(seg + 1) % dense.length], f = (at - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
    xs.push(a[0] + (b[0] - a[0]) * f);
    ys.push(a[1] + (b[1] - a[1]) * f);
  }
  for (let j = 0; j < n; j++) {
    const dx = xs[(j + 1) % n] - xs[(j - 1 + n) % n], dy = ys[(j + 1) % n] - ys[(j - 1 + n) % n], d = Math.hypot(dx, dy) || 1;
    tx.push(dx / d);
    ty.push(dy / d);
  }
  const track = { name: def.name, half: def.width / 2, n, step, len, xs, ys, tx, ty };
  // Dice lie three across the road at each place the track names.
  track.dice = (def.dice || []).flatMap((f) => [-0.55, 0, 0.55].map((o) => across(track, Math.round(f * n) % n, o * track.half)));
  return track;
}

// A point `side` units to the right of the centre line at sample j (right as the cars drive).
function across(track, j, side) {
  return { x: track.xs[j] - track.ty[j] * side, y: track.ys[j] + track.tx[j] * side };
}

// Where a car is on the track: the nearest sample close to where it was (`hint`), its distance from that sample,
// how far right of the centre line it is, and how far past the sample.
export function locate(track, x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let k = -BACK; k <= AHEAD; k++) {
    const j = (hint + k + track.n) % track.n, d = (x - track.xs[j]) ** 2 + (y - track.ys[j]) ** 2;
    if (d < bestD) { bestD = d; best = j; }
  }
  const dx = x - track.xs[best], dy = y - track.ys[best];
  return { i: best, dist: Math.sqrt(bestD), side: dy * track.tx[best] - dx * track.ty[best], along: dx * track.tx[best] + dy * track.ty[best] };
}

// Starting slot k (0 is pole): two staggered columns behind the start line.
export function gridSlot(track, k) {
  const col = k % 2, back = 44 + (Math.floor(k / 2) + col * 0.5) * 50;
  const i = Math.round((track.len - back) / track.step) % track.n;
  return { ...across(track, i, (col ? 1 : -1) * track.half * 0.42), a: Math.atan2(track.ty[i], track.tx[i]), i, total: -back };
}

// ---------- items ----------

// Which item a die gives. back: 0 for the leader, 1 for the last car. The leader never gets a Magnet.
export function rollItem(back, rnd = Math.random) {
  const odds = [['spring', 0.15 + 0.25 * back], ['marbles', 0.5 - 0.4 * back], ['cork', 0.35 - 0.2 * back], ['magnet', 0.35 * back]];
  let r = rnd();
  for (const [item, share] of odds) { if (r < share) return item; r -= share; }
  return 'spring';
}

// A phone asked to use its item. True when it had one and could use it.
export function useItem(cup, id) {
  const car = cup.cars.find((c) => c.id === id);
  if (!car || cup.phase !== 'race' || car.done != null || car.away || !car.item) return false;
  const item = car.item;
  car.item = null;
  if (item === 'spring') car.spring = TUNE.spring;
  if (item === 'cork') car.cork = TUNE.cork;
  if (item === 'magnet') car.magnet = TUNE.magnet;
  if (item === 'marbles') {
    const cos = Math.cos(car.a), sin = Math.sin(car.a);
    for (const [back, side] of [[32, -13], [48, 13], [64, 0]]) {
      cup.marbles.push({ x: car.x - cos * back - sin * side, y: car.y - sin * back + cos * side, until: cup.t + TUNE.marbleLife, by: id, safe: cup.t + 0.6 });
    }
  }
  cup.events.push({ e: 'use', id, item });
  return true;
}

// ---------- the cup ----------

// ids: the players. defs: tracks from tracks.js; a cup runs RACES of them (a random pick when there are more).
export function createCup(ids, defs, rnd = Math.random) {
  const picks = defs.length > RACES ? shuffle(defs, rnd).slice(0, RACES) : defs;
  const cup = {
    tracks: Array.from({ length: RACES }, (_, r) => buildTrack(picks[r % picks.length])),
    race: 0, phase: 'grid', clock: 0, t: 0, closing: null, marbles: [], dice: [], events: [], rnd,
    cars: ids.map((id) => ({ id, away: false, turn: 0, brake: false, pts: 0, got: 0, place: 0 })),
  };
  lineUp(cup, shuffle(ids, rnd));
  return cup;
}

function lineUp(cup, order) {
  const track = cup.tracks[cup.race];
  cup.t = 0;
  cup.closing = null;
  cup.marbles = [];
  cup.dice = track.dice.map((d) => ({ ...d, at: 0 }));
  order.forEach((id, k) => {
    const car = cup.cars.find((c) => c.id === id);
    Object.assign(car, gridSlot(track, k), {
      speed: 0, steer: 0, kx: 0, ky: 0, along: 0, lap: 0, item: null, spring: 0, cork: 0, magnet: 0, skid: 0,
      spin: 0, lost: 0, wrongFor: 0, wrong: false, off: false, done: null, got: 0, place: k + 1,
    });
  });
  cup.order = standings(cup.cars);
}

// Best first: cars that finished by their time, the rest by distance covered.
export function standings(cars) {
  return [...cars].sort((a, b) => (a.done ?? Infinity) - (b.done ?? Infinity) || b.total - a.total);
}

export const lapOf = (cup, car) => Math.min(LAPS, Math.max(1, Math.floor(car.total / cup.tracks[cup.race].len) + 1));
export const racePoints = (cars, place) => cars - place + 1; // with 8 cars: 8 for the winner, 1 for the last
export const cupRanking = (cup) => rankBy(cup.cars.map((c) => [c.id, c.pts]));

// A cup in teams. sides: 0 or 1 for each of cup.cars. A team's cup points are the average of its drivers' points,
// so three drivers against one is fair: [cream, red].
export const teamPoints = (cup, sides) => [0, 1].map((side) => {
  const pts = cup.cars.filter((_, i) => sides[i] === side).map((c) => c.pts);
  return pts.reduce((sum, n) => sum + n, 0) / pts.length;
});
export const teamRanking = (cup, sides) => teamOrder(cup.cars.map((c) => c.id), sides, teamPoints(cup, sides));

// One step of the whole game. Before calling it, set each car's `turn` (-1 is full left, 1 full right, anything
// between steers gently), `brake` and `away`. What happened lands in cup.events for the TV to turn into sound, buzz and words.
export function stepCup(cup, dt = STEP) {
  const T = TUNE;
  cup.clock += dt;
  if (cup.phase === 'grid') {
    if (cup.clock >= T.grid) { cup.phase = 'race'; cup.clock = 0; cup.events.push({ e: 'go' }); }
    return;
  }
  if (cup.phase === 'result') {
    if (cup.clock < T.show) return;
    if (cup.race + 1 >= RACES) { cup.phase = 'over'; cup.events.push({ e: 'over' }); return; }
    cup.race++;
    cup.phase = 'grid';
    cup.clock = 0;
    lineUp(cup, [...cup.cars].sort((a, b) => a.pts - b.pts || b.place - a.place).map((c) => c.id)); // the cup leader starts last
    cup.events.push({ e: 'grid' });
    return;
  }
  if (cup.phase !== 'race') return;

  const track = cup.tracks[cup.race];
  cup.t += dt;
  for (const car of cup.cars) stepCar(cup, track, car, dt);
  bump(cup);

  const racing = cup.cars.filter((c) => c.done == null);
  for (const die of cup.dice) {
    if (cup.t < die.at) continue;
    const car = racing.find((c) => !c.item && Math.hypot(c.x - die.x, c.y - die.y) <= T.body + 13);
    if (!car) continue;
    die.at = cup.t + T.dieBack;
    car.item = rollItem(cup.cars.length > 1 ? (car.place - 1) / (cup.cars.length - 1) : 0, cup.rnd);
    cup.events.push({ e: 'pick', id: car.id, item: car.item });
  }
  cup.marbles = cup.marbles.filter((m) => {
    if (cup.t >= m.until) return false;
    const car = racing.find((c) => !(c.id === m.by && cup.t < m.safe) && Math.hypot(c.x - m.x, c.y - m.y) <= T.body + 7);
    if (!car) return true;
    if (car.cork <= 0) { car.skid = T.skid; cup.events.push({ e: 'skid', id: car.id }); }
    return false;
  });

  for (const car of racing) {
    const lap = Math.floor(car.total / track.len);
    if (lap > car.lap) { car.lap = lap; if (lap < LAPS) cup.events.push({ e: 'lap', id: car.id, lap: lap + 1 }); }
    if (car.total >= LAPS * track.len) { car.done = cup.t; cup.events.push({ e: 'finish', id: car.id }); }
  }
  cup.order = standings(cup.cars);
  cup.order.forEach((c, i) => { c.place = i + 1; });

  if (cup.closing == null && cup.order[0].done != null) { cup.closing = T.close; cup.events.push({ e: 'closing', id: cup.order[0].id }); }
  if (cup.closing != null) cup.closing -= dt;
  const here = cup.cars.filter((c) => !c.away);
  if ((here.length && here.every((c) => c.done != null)) || (cup.closing != null && cup.closing <= 0) || cup.t >= T.limit) {
    for (const c of cup.cars) { c.got = racePoints(cup.cars.length, c.place); c.pts += c.got; }
    cup.phase = 'result';
    cup.clock = 0;
    cup.closing = null;
    cup.marbles = [];
    cup.events.push({ e: 'raceEnd', id: cup.order[0].id });
  }
}

function stepCar(cup, track, car, dt) {
  const T = TUNE, driving = car.done == null && !car.away;
  for (const f of ['spring', 'cork', 'magnet', 'skid']) car[f] = Math.max(0, car[f] - dt);
  const hands = driving && car.skid <= 0, braking = hands && car.brake; // a skidding car does not answer
  car.steer += ((hands ? car.turn : 0) - car.steer) * Math.min(1, T.ease * dt);

  let top = driving ? T.top : 0;
  if (car.off) top *= T.off;
  if (braking) top *= T.slow; else if (Math.abs(car.steer) > 0.5) top *= T.corner;
  if (car.spring > 0) top *= T.springX;
  if (car.magnet > 0) top *= T.magnetX;
  if (car.skid > 0) top *= T.skidX;
  const rate = car.speed < top ? T.acc * (car.spring > 0 ? 2 : 1) : braking ? T.brake : T.drag;
  car.speed += Math.max(-rate * dt, Math.min(rate * dt, top - car.speed));

  if (driving && car.magnet > 0) { // the Magnet leans the car toward the one ahead
    const ahead = cup.order[car.place - 2];
    if (ahead && ahead.done == null && Math.hypot(ahead.x - car.x, ahead.y - car.y) < 420) {
      car.a += Math.max(-1, Math.min(1, turnTo(Math.atan2(ahead.y - car.y, ahead.x - car.x) - car.a))) * 1.6 * dt;
    }
  }
  car.a += car.steer * T.turn * Math.min(1, car.speed / 70) * dt;
  car.spin = car.skid > 0 ? car.spin + 14 * dt : 0;
  const fade = Math.exp(-4 * dt);
  car.kx *= fade;
  car.ky *= fade;
  car.x = Math.max(T.body, Math.min(BOX.w - T.body, car.x + (Math.cos(car.a) * car.speed + car.kx) * dt));
  car.y = Math.max(T.body, Math.min(BOX.h - T.body, car.y + (Math.sin(car.a) * car.speed + car.ky) * dt));

  const loc = locate(track, car.x, car.y, car.i);
  if (loc.dist <= track.half * NEAR) {
    let di = loc.i - car.i;
    if (di > track.n / 2) di -= track.n;
    if (di < -track.n / 2) di += track.n;
    car.total += di * track.step + loc.along - car.along;
    car.i = loc.i;
    car.along = loc.along;
    car.lost = 0;
    car.off = Math.abs(loc.side) > track.half;
  } else { // too far from the road to count: back within T.lost seconds, or be put back where it left
    car.off = true;
    car.lost += dt;
    if (car.lost >= T.lost) {
      car.total -= car.along;
      Object.assign(car, { x: track.xs[car.i], y: track.ys[car.i], a: Math.atan2(track.ty[car.i], track.tx[car.i]), speed: 0, steer: 0, kx: 0, ky: 0, along: 0, lost: 0 });
      cup.events.push({ e: 'back', id: car.id });
    }
  }
  const facing = Math.cos(car.a) * track.tx[car.i] + Math.sin(car.a) * track.ty[car.i];
  car.wrongFor = driving && facing < -0.3 && car.speed > 30 ? car.wrongFor + dt : 0;
  car.wrong = car.wrongFor > 1.2;
}

// Cars shove each other like the discs in Bumper Arena. A corked car shoves harder and is shoved less.
function bump(cup) {
  const T = TUNE, cars = cup.cars.filter((c) => c.done == null);
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
      if (dist >= T.body * 2 || dist === 0) continue;
      const nx = dx / dist, ny = dy / dist, overlap = T.body * 2 - dist;
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
      const closing = (Math.cos(b.a) * b.speed + b.kx - Math.cos(a.a) * a.speed - a.kx) * nx
        + (Math.sin(b.a) * b.speed + b.ky - Math.sin(a.a) * a.speed - a.ky) * ny;
      if (closing >= 0) continue;
      const kick = Math.max(20, -closing * (1 + T.bounce) / 2);
      const ka = a.cork > 0 ? 0.25 : b.cork > 0 ? 1.6 : 1, kb = b.cork > 0 ? 0.25 : a.cork > 0 ? 1.6 : 1;
      a.kx -= nx * kick * ka; a.ky -= ny * kick * ka;
      b.kx += nx * kick * kb; b.ky += ny * kick * kb;
      if (a.cork <= 0) a.speed *= 0.92;
      if (b.cork <= 0) b.speed *= 0.92;
      if (closing < -40) cup.events.push({ e: 'bump', ids: [a.id, b.id] }); // a real knock, not two cars rubbing along
    }
  }
}

// A simple driver, for the test that runs a whole cup without phones: the { turn, brake } a player with the two
// buttons would give to follow the centre line.
export function autoSteer(track, car, look = 9) {
  const j = (car.i + look) % track.n;
  const d = turnTo(Math.atan2(track.ys[j] - car.y, track.xs[j] - car.x) - car.a);
  if (Math.abs(d) < 0.06) return { turn: 0, brake: false };
  const turn = d > 0 ? 1 : -1;
  return { turn, brake: Math.abs(d) > 1 && Math.sign(car.turn) === turn };
}
