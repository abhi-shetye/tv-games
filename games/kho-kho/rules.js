// Kho Kho: two innings, and the teams swap. The chasing team sits in a row across the middle of the court and
// one of its players chases: fast, but slow to turn. Next to a seated team-mate the chaser gives the Kho: the
// mate springs up on the far side of the seat and chases, and the old chaser sits down. The other team runs,
// three at a time. A tag is a touch and a point; most tags wins.
// The field is 16 wide and 9 high. No DOM and no timers, so Node can test it (test/v9-d.test.js).
import { body, steer, walk, keepIn, apart, gap, touching } from '../../kit/field.js';
import { edgeOf, membersOf, teamOrder } from '../../kit/teams.js';

export const COURT = [0.5, 1.3, 15.5, 8.7]; // units: the court as [x0, y0, x1, y1]; runners who wait stand above it
export const ROW = [2.5, 5, 13.5]; // units: the row of seats goes from x to x at this y: [x0, y, x1]
export const INNING = 60; // seconds one team chases
export const BREAK = 3; // seconds between the two innings
export const RUNNERS = 3; // runners in the court at once
export const KHO_REACH = 0.6; // units between the chaser's edge and a seated mate's: a Kho works from this far
const KHO_WAIT = 2; // seconds from one Kho to the next
const CHASE_SPEED = 5.3, RUN_SPEED = 4.6; // units a second
const TURN = 3; // how fast the chaser's speed follows the stick (a runner has 12): the chaser turns slowly
const BURST = 1.4, BURST_TIME = 1; // after a Kho the new chaser is this much faster, with a direct stick, for so many seconds
const SAFE = 1; // seconds a runner who has just come in cannot be tagged
const TAG = 0.05; // units between the edges: closer than this is a tag
const SPOTS = [[1.7, 2.5], [14.3, 2.5], [1.7, 7.5], [14.3, 7.5], [8, 2.3], [8, 7.7]]; // units: where runners come in; the spots furthest from the chaser are used

export const sizeOf = (players) => (players > 8 ? 0.45 : 0.52); // units: a player's radius, team band and all

// sides: 0 or 1 for each player. The Cream team (0) chases first.
export function newGame(sides, { inning = INNING, pause = BREAK } = {}) {
  const r = sizeOf(sides.length);
  const s = {
    sides, length: inning, pause, t: 0, score: [0, 0], over: false,
    men: sides.map((side) => body(0, 0, r, { side, edge: edgeOf(sides, side), role: 'wait', safe: 0, burst: 0, tags: 0, khos: 0 })),
    inning: 0, chasing: 0, chaser: -1, clock: inning, wait: 0, khoAt: 0, queue: 0,
  };
  startInning(s, 0);
  return s;
}

// A man's role: 'chase', 'seat' (wait for a Kho), 'run', 'tagged' or 'wait' (a runner whose turn has not come).
function startInning(s, inning) {
  const chasers = membersOf(s.sides, inning), [x0, y, x1] = ROW;
  Object.assign(s, { inning, chasing: inning, chaser: chasers[0], clock: s.length, khoAt: 0, queue: 0 });
  for (const m of s.men) Object.assign(m, { vx: 0, vy: 0, burst: 0, role: m.side === inning ? 'seat' : 'wait' });
  Object.assign(s.men[s.chaser], { role: 'chase', x: COURT[0] + 1, y });
  chasers.slice(1).forEach((i, k) => Object.assign(s.men[i], { x: x0 + ((k + 0.5) * (x1 - x0)) / (chasers.length - 1), y }));
  enter(s);
}

// The next runners come in, up to three: the team's players in turn, round and round.
function enter(s) {
  const team = membersOf(s.sides, 1 - s.chasing), count = Math.min(RUNNERS, team.length), C = s.men[s.chaser];
  const far = ([x, y]) => Math.hypot(x - C.x, y - C.y), spots = [...SPOTS].sort((a, b) => far(b) - far(a));
  for (const i of team) if (s.men[i].role !== 'run') s.men[i].role = 'wait';
  for (let k = 0; k < count; k++) Object.assign(s.men[team[(s.queue + k) % team.length]], { role: 'run', x: spots[k][0], y: spots[k][1], vx: 0, vy: 0, safe: s.t + SAFE });
  s.queue = (s.queue + count) % team.length;
  bench(s);
}

// The runners who are not in the court stand in a row above it, on their own team's side.
function bench(s) {
  const side = 1 - s.chasing, off = membersOf(s.sides, side).filter((i) => s.men[i].role !== 'run'), step = Math.min(1, 4.4 / off.length);
  off.forEach((i, k) => Object.assign(s.men[i], { x: side ? 13.4 - k * step : 2.6 + k * step, y: 0.65, vx: 0, vy: 0 }));
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const move = (s, who, x, y) => steer(s.men[who], x, y);

// The seated team-mate that a Kho would go to now: the nearest one within reach of the chaser, or -1.
export function khoMate(s) {
  const C = s.men[s.chaser];
  let best = -1;
  s.men.forEach((m, i) => { if (m.role === 'seat' && gap(C, m) < KHO_REACH && (best < 0 || gap(C, m) < gap(C, s.men[best]))) best = i; });
  return best;
}

// The chaser gives the Kho. False when it cannot be: not the chaser, nobody seated within reach, too soon after
// the last one, or between the innings. After a Kho, s.chaser is the new chaser.
export function kho(s, who) {
  if (s.over || s.wait > 0 || who !== s.chaser || s.t < s.khoAt) return false;
  const to = khoMate(s);
  if (to < 0) return false;
  const C = s.men[who], M = s.men[to], sx = M.x, sy = M.y, d = Math.hypot(sx - C.x, sy - C.y) || 1, far = M.r + C.r + 0.05;
  Object.assign(M, { role: 'chase', x: sx + ((sx - C.x) / d) * far, y: sy + ((sy - C.y) / d) * far, vx: 0, vy: 0, burst: s.t + BURST_TIME }); // up on the far side of the seat
  Object.assign(C, { role: 'seat', x: sx, y: sy, vx: 0, vy: 0 });
  keepIn(M, ...COURT);
  C.khos++;
  s.chaser = to;
  s.khoAt = s.t + KHO_WAIT;
  return true;
}

// One step. Returns { tagged: [who, ...], entered: new runners came in, swapped: the first innings just ended
// and the teams swapped, began: the second innings just started }.
export function step(s, dt) {
  const ev = { tagged: [], entered: false, swapped: false, began: false };
  if (s.over) return ev;
  s.t += dt;
  if (s.wait > 0) { s.wait -= dt; ev.began = s.wait <= 0; return ev; }
  const C = s.men[s.chaser], burst = s.t < C.burst;
  const seats = s.men.filter((m) => m.role === 'seat'), runners = s.men.filter((m) => m.role === 'run');
  walk(C, dt, CHASE_SPEED * C.edge * (burst ? BURST : 1), burst ? 12 : TURN);
  for (const m of runners) walk(m, dt, RUN_SPEED * m.edge);
  runners.forEach((a, k) => { for (const b of runners.slice(k + 1)) apart(a, b); });
  for (const m of [C, ...runners]) { // a seated player is in everyone's way
    for (const seat of seats) apart(m, seat, 1);
    keepIn(m, ...COURT);
  }
  s.men.forEach((m, i) => {
    if (m.role !== 'run' || s.t < m.safe || !touching(C, m, TAG)) return;
    m.role = 'tagged';
    s.score[s.chasing]++;
    C.tags++;
    ev.tagged.push(i);
  });
  if (ev.tagged.length) bench(s);
  if (!s.men.some((m) => m.role === 'run')) { enter(s); ev.entered = true; }
  s.clock -= dt;
  if (s.clock > 0) return ev;
  if (s.inning) s.over = true;
  else { startInning(s, 1); s.wait = s.pause; ev.swapped = true; }
  return ev;
}

// The order of the match as groups of players: the team with more tags, then the other; level is one group.
export const order = (s) => teamOrder(s.sides.map((_, i) => i), s.sides, s.score);
