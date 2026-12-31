// Castle Siege: a side view. Each team has a wall of bricks with its flag behind it, and a catapult for each
// player. Slide to set the angle, hold to charge (the power swings up and down), let go to fire. A stone knocks
// out the brick it hits and the bricks above drop. Hit the other flag to win the round.
// The field is 16 wide and 9 high; y is the height above the ground. The Cream team has the left end.
// Players are positions 0..n-1. No DOM and no timers, so Node can test it (test/v9-f.test.js).
import { membersOf, teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // the field, units
export const COLS = 3, ROWS = 6; // the bricks of a whole wall: columns and rows
export const BRICK = 0.5; // a brick's width and height, units
export const BACK = 1.2; // from a team's end of the field to the back of its wall, units: the flag stands in between
export const POLE = 0.6, FLAG_HALF = 0.3, FLAG_TOP = 1.5; // the flag: its place from the team's end, half its width and its height, units
export const STONE = 0.16; // radius of a stone, units
export const RIDE = 0.55; // height of a catapult's cup, where its stone starts, units
export const SWING = 1.2; // seconds for the charge to go from nothing to full; it takes as long to come down again
const FIRST = 3.5, ROW = 4.3, GAP = 0.95; // catapults: the first one's place from the team's end, the room for all of them and the most between two, units
const GRAVITY = 9; // units a second, every second
const SLOW = 5, FAST = 12; // a stone's speed with no charge and with a full one, units a second
const LOW = 20, HIGH = 60; // the flattest and the steepest aim, degrees: no stone comes down steeply enough to reach the flag over a whole wall
const LOAD = 2, MIN_LOAD = 0.5; // seconds to load a catapult, and the least for a team that is much smaller

const place = (side, d) => (side ? W - d : d); // a distance from a team's end, as an x of the field
const angleOf = (y) => ((HIGH - (HIGH - LOW) * y) * Math.PI) / 180;

// A new round. sides: 0 or 1 for each player (ctx.sides). walls[side][column] is how many bricks stand in that
// column; column 0 is the one nearest the flag. A smaller team loads faster: both teams throw about as many stones.
export function newRound(sides) {
  const cats = sides.map(() => null);
  for (const side of [0, 1]) {
    const crew = membersOf(sides, side), gap = Math.min(GAP, ROW / crew.length);
    const load = Math.max(MIN_LOAD, LOAD * Math.min(1, crew.length / (sides.length - crew.length)));
    crew.forEach((who, k) => { cats[who] = { side, x: place(side, FIRST + k * gap), angle: angleOf(0.5), held: false, since: null, wait: 0, load }; });
  }
  return { t: 0, cats, walls: [Array(COLS).fill(ROWS), Array(COLS).fill(ROWS)], stones: [], down: [false, false] }; // down[side]: that team's flag is hit
}

export const bricks = (s, side) => s.walls[side].reduce((sum, n) => sum + n, 0);

// The slider of a catapult: 0 is the steepest aim and 1 the flattest. False for anything else.
export function aim(s, who, y) {
  const c = s.cats[who];
  if (!c || !Number.isFinite(y) || y < 0 || y > 1) return false;
  c.angle = angleOf(y);
  return true;
}

// The charge of a catapult from 0 to 1, or null when it is not charging. It swings up and down while it is held.
export function chargeOf(s, who) {
  const c = s.cats[who];
  if (!c || c.since === null) return null;
  return 1 - Math.abs(1 - (((s.t - c.since) / SWING) % 2));
}

// The hold button of a catapult, pressed (true) or let go (false). Holding charges a loaded catapult, and one
// that is still loading as soon as it is ready. Letting go fires: then it returns 'fire'. False for a bad value.
export function hold(s, who, down) {
  const c = s.cats[who];
  if (!c || typeof down !== 'boolean') return false;
  const power = chargeOf(s, who);
  c.held = down;
  if (down || power === null) return true;
  const speed = SLOW + (FAST - SLOW) * power, way = c.side ? -1 : 1;
  s.stones.push({ x: c.x, y: RIDE, vx: way * Math.cos(c.angle) * speed, vy: Math.sin(c.angle) * speed, side: c.side, by: who });
  c.since = null;
  c.wait = c.load;
  return 'fire';
}

// A phone that dropped out: its catapult stands down without a shot.
export function rest(s, who) {
  const c = s.cats[who];
  if (c) { c.held = false; c.since = null; }
}

// One step. Returns { knock: [{ side, by }] for every brick knocked out of that side's wall, flag: [{ side, by }]
// for a flag that was hit, thud: a stone fell on the ground }.
export function step(s, dt) {
  s.t += dt;
  const out = { knock: [], flag: [], thud: false };
  for (const c of s.cats) {
    c.wait = Math.max(0, c.wait - dt);
    if (c.held && c.wait <= 0 && c.since === null) c.since = s.t;
  }
  s.stones = s.stones.filter((stone) => {
    stone.vy -= GRAVITY * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    const side = 1 - stone.side, d = place(side, stone.x), col = Math.floor((d - BACK) / BRICK); // the other team's end: how far from it, and over which column
    if (col >= 0 && col < COLS && s.walls[side][col] > 0 && stone.y - STONE < s.walls[side][col] * BRICK) {
      s.walls[side][col]--; // the brick it hit is gone, and the bricks above it drop
      out.knock.push({ side, by: stone.by });
      return false;
    }
    if (Math.abs(d - POLE) < FLAG_HALF + STONE && stone.y - STONE < FLAG_TOP) {
      s.down[side] = true;
      out.flag.push({ side, by: stone.by });
      return false;
    }
    if (stone.y > STONE && stone.x > 0 && stone.x < W) return true;
    out.thud = true;
    return false;
  });
  return out;
}

// The order of the round as groups of players, or null while it is on. A flag that is hit ends it. When the
// time is up, the wall with more bricks wins; the same number is shared.
export function order(s, limit) {
  const [cream, red] = s.down;
  if (!cream && !red && s.t < limit) return null;
  return teamOrder(s.cats.map((_, who) => who), s.cats.map((c) => c.side), cream || red ? [+red, +cream] : [bricks(s, 0), bricks(s, 1)]);
}
