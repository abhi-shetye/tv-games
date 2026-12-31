// Crew Ships: two ships on a sea with a few rocks, one ship for each team. The crew share the jobs: the helm
// steers, the gunners fire broadsides and the carpenter mends the hull. Sink the other ship, or have more hull
// when the time is up. The sea is 16 by 9 units and y grows downward; players are positions 0..n-1.
// No DOM and no timers, so Node can test it (test/v9-f.test.js).
import { steer } from '../../kit/field.js';
import { membersOf, edgeOf, teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // the sea, units
export const HULL = 100; // the hull of a whole ship, points
export const PART = 0.62, BEAM = 0.42; // a hull is three circles in a row: units from one to the next, and their radius
export const BALL = 0.13; // radius of a cannon ball, units
export const PLANKS = 4; // planks a carpenter can hold
const SLOW = 1, FAST = 2.6; // a ship's speed with the stick at rest and at full tilt, units a second
const GAIN = 1.5; // how fast the speed follows the stick, 1 / seconds
const TURN = 1.5; // how fast a ship turns toward the stick, radians a second
const LOAD = 2.5; // seconds to load a gun
const BALL_SPEED = 7, RANGE = 5.5; // a ball's speed in units a second, and how far it flies in units
const HIT = 12, ROCK = 8; // hull that a ball and a rock take, points
const ROCK_WAIT = 1.2; // seconds before the same ship can be hurt by a rock again
const MEND = 2; // hull that one plank mends, points
const PLANK_TIME = 2; // seconds for a ship's carpenters to get one new plank between them

// The guns each job can fire: 0 the left side, 1 the right side, 2 the bow.
export const GUNS = { solo: [0, 1], helm: [], guns: [0, 1], left: [0], right: [1], bow: [2], carp: [] };

// The jobs of a crew of m players. One player does it all ('solo'); two are helm and a gunner for both sides.
export function jobsOf(m) {
  if (m < 3) return m === 1 ? ['solo'] : ['helm', 'guns'];
  return Array.from({ length: m }, (_, k) => ['helm', 'left', 'right', 'carp', 'bow', 'carp'][k] ?? (k % 2 ? 'right' : 'left'));
}

// A new round. sides: 0 or 1 for each player (ctx.sides). The jobs go one place round the crew every round.
// The Cream ship starts on the left and the Red ship on the right; they sail past each other. The rocks are the
// same for both: every rock has a twin on the other side of the middle.
export function newRound(sides, round = 1, rnd = Math.random) {
  const crew = sides.map(() => null);
  const ships = [0, 1].map((side) => {
    const members = membersOf(sides, side), jobs = jobsOf(members.length);
    members.forEach((who, k) => { crew[who] = { side, job: jobs[(k + round - 1) % jobs.length], wait: [0, 0, 0], planks: PLANKS }; });
    const count = (has) => jobs.filter(has).length;
    return {
      side, x: side ? W - 2.5 : 2.5, y: side ? 2.6 : H - 2.6, a: side ? Math.PI : 0, v: SLOW, sx: 0, sy: 0, hull: HULL, safe: 0,
      edge: edgeOf(sides, side), // the smaller crew loads a little faster
      share: [0, 1, 2].map((gun) => count((job) => GUNS[job].includes(gun))), // gunners on each gun: they load in turn, so more gunners do not fire more
      carps: count((job) => job === 'carp'),
    };
  });
  const rocks = [];
  for (let tries = 0; rocks.length < 4 && tries < 80; tries++) {
    const rock = { x: 4.5 + rnd() * 2.5, y: 2 + rnd() * (H - 4), r: 0.45 + rnd() * 0.25 }, twin = { x: W - rock.x, y: H - rock.y, r: rock.r };
    if (Math.hypot(rock.x - ships[0].x, rock.y - ships[0].y) < 3 || [...rocks, twin].some((o) => Math.hypot(o.x - rock.x, o.y - rock.y) < 2.4)) continue;
    rocks.push(rock, twin);
  }
  return { t: 0, ships, crew, rocks, balls: [] };
}

// The three circles of a ship's hull, stern to bow.
export const partsOf = (ship) => [-PART, 0, PART].map((k) => ({ x: ship.x + Math.cos(ship.a) * k, y: ship.y + Math.sin(ship.a) * k }));

// Which guns of a side's ship are loaded: [left, right, bow]. A gun that nobody mans is null.
export const loaded = (s, side) => [0, 1, 2].map((gun) => (s.ships[side].share[gun] ? s.crew.some((c) => c.side === side && GUNS[c.job].includes(gun) && c.wait[gun] <= 0) : null));

// The helm's stick: x and y from -1 to 1. False for a player who is not at the helm, and for anything but two numbers.
export function helm(s, who, x, y) {
  const c = s.crew[who];
  return !!c && (c.job === 'solo' || c.job === 'helm') && steer(s.ships[c.side], x, y);
}

// A press of button i on a player's phone: 0, or 1 for the second button of the gunner who has both sides.
// False when it does nothing (no such button, the gun is not loaded, no plank, the hull is whole, the ship is
// sunk). Else what it did: { gun, wait } for a shot (wait: seconds until that gun is loaded again) or { mend }.
export function press(s, who, i) {
  const c = s.crew[who], ship = c && s.ships[c.side];
  if (!c || ship.hull <= 0 || !(i === 0 || (i === 1 && c.job === 'guns'))) return false;
  if (c.job === 'carp') {
    if (c.planks < 1 || ship.hull >= HULL) return false;
    c.planks -= 1;
    ship.hull = Math.min(HULL, ship.hull + MEND);
    return { mend: MEND };
  }
  if (!GUNS[c.job].length) return false;
  const cos = Math.cos(ship.a), sin = Math.sin(ship.a), foe = s.ships[1 - c.side];
  // One player alone has one Fire button: it fires the side the other ship is on.
  const gun = c.job === 'solo' ? ((foe.x - ship.x) * -sin + (foe.y - ship.y) * cos > 0 ? 1 : 0) : c.job === 'guns' ? i : GUNS[c.job][0];
  if (c.wait[gun] > 0) return false;
  c.wait[gun] = (LOAD * ship.share[gun]) / ship.edge;
  const way = gun === 2 ? [cos, sin] : gun === 1 ? [-sin, cos] : [sin, -cos]; // the bow, the right side (y grows downward), the left side
  for (const k of gun === 2 ? [PART + BEAM] : [-PART, 0, PART]) { // a broadside is three balls; the bow gun fires one
    s.balls.push({ x: ship.x + cos * k, y: ship.y + sin * k, vx: way[0] * BALL_SPEED, vy: way[1] * BALL_SPEED, side: c.side, left: RANGE / BALL_SPEED });
  }
  return { gun, wait: c.wait[gun] };
}

// One step. Returns { hit: sides whose ship a ball hit, rock: sides whose ship ran on a rock, splash: [[x, y]]
// where a ball fell in the sea }.
export function step(s, dt) {
  s.t += dt;
  const out = { hit: [], rock: [], splash: [] };
  for (const c of s.crew) {
    c.wait = c.wait.map((w) => Math.max(0, w - dt));
    if (c.job === 'carp') c.planks = Math.min(PLANKS, c.planks + dt / (PLANK_TIME * s.ships[c.side].carps));
  }
  for (const ship of s.ships) {
    if (ship.hull <= 0) continue;
    ship.safe = Math.max(0, ship.safe - dt);
    const tilt = Math.hypot(ship.sx, ship.sy);
    if (tilt > 0.15) { // the ship turns toward where the stick points, by the shorter way round
      const d = Math.atan2(ship.sy, ship.sx) - ship.a, turn = Math.atan2(Math.sin(d), Math.cos(d));
      ship.a += Math.max(-TURN * dt, Math.min(TURN * dt, turn));
    }
    ship.v += (SLOW + (FAST - SLOW) * tilt - ship.v) * Math.min(1, GAIN * dt); // it always sails
    ship.x += Math.cos(ship.a) * ship.v * dt;
    ship.y += Math.sin(ship.a) * ship.v * dt;
    for (const rock of s.rocks) {
      for (const p of partsOf(ship)) {
        const dx = p.x - rock.x, dy = p.y - rock.y, d = Math.hypot(dx, dy), over = rock.r + BEAM - d;
        if (over <= 0 || d === 0) continue;
        ship.x += (dx / d) * over;
        ship.y += (dy / d) * over;
        if (ship.safe > 0) continue;
        ship.safe = ROCK_WAIT;
        ship.v = SLOW / 2;
        ship.hull = Math.max(0, ship.hull - ROCK);
        out.rock.push(ship.side);
      }
    }
  }
  const [a, b] = s.ships; // two ships that touch push each other away
  if (a.hull > 0 && b.hull > 0) {
    for (const p of partsOf(a)) {
      for (const q of partsOf(b)) {
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), over = BEAM * 2 - d;
        if (over <= 0 || d === 0) continue;
        a.x -= (dx / d) * over / 2; a.y -= (dy / d) * over / 2;
        b.x += (dx / d) * over / 2; b.y += (dy / d) * over / 2;
      }
    }
  }
  for (const ship of s.ships) { // the whole ship stays on the sea
    ship.x = Math.max(PART + BEAM, Math.min(W - PART - BEAM, ship.x));
    ship.y = Math.max(PART + BEAM, Math.min(H - PART - BEAM, ship.y));
  }
  s.balls = s.balls.filter((ball) => {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.left -= dt;
    if (s.rocks.some((rock) => Math.hypot(ball.x - rock.x, ball.y - rock.y) < rock.r + BALL)) return false;
    const foe = s.ships[1 - ball.side];
    if (foe.hull > 0 && partsOf(foe).some((p) => Math.hypot(ball.x - p.x, ball.y - p.y) < BEAM + BALL)) {
      foe.hull = Math.max(0, foe.hull - HIT);
      out.hit.push(foe.side);
      return false;
    }
    if (ball.left > 0 && ball.x > 0 && ball.x < W && ball.y > 0 && ball.y < H) return true;
    out.splash.push([ball.x, ball.y]);
    return false;
  });
  return out;
}

// The order of the round as groups of players, or null while it is on. A sunk ship ends it; when the time is
// up the ship with more hull wins. The same hull, or both sunk at once: the teams share.
export function order(s, limit) {
  const [a, b] = s.ships;
  if (a.hull > 0 && b.hull > 0 && s.t < limit) return null;
  return teamOrder(s.crew.map((_, who) => who), s.crew.map((c) => c.side), [a.hull, b.hull]);
}
