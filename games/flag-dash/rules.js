// Flag Dash: capture the flag for two teams. The field is 16 by 9. The Cream team (side 0) has the left half and
// the Red team (side 1) the right half; a base circle at each end holds that team's flag. Touch the other flag to
// take it and bring it to your own base. In the other team's half an enemy's touch sends you home.
// No DOM and no timers, so Node can test it (test/v9-b.test.js). Chor Police and Brick Relay are played with the
// runners of this file (sizeOf, lineUp, stick, burst, dashing, move, near).
import { body, steer, walk, keepIn, touching, apart, outOf } from '../../kit/field.js';
import { membersOf, edgeOf, teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // units: the field
export const SPEED = 4.5; // units a second: a runner at full tilt
export const DASH = 2.4, DASH_TIME = 0.22, DASH_WAIT = 2; // a dash: times the walking speed, seconds it lasts, seconds before the next one
export const GOAL = 3; // captures that win the match
export const TIME = 180; // seconds: then the team with more captures wins
export const BASE = 1.3; // units: the radius of a base circle
const BASE_X = 1.7; // units: from an end of the field to the middle of its base
const FLAG = 0.3; // units: the radius of a flag, for the touch
const HOLD = 2; // seconds a tagged runner stands at the base
const REACH = 0.05; // units: a tag works from this far off
const START = 3.4; // units: from its own end to where a team lines up
const RING = 0.7, TURN = 2.4; // where the tagged stand in their base: units from its middle, and radians from one player's place to the next

// The wall blocks as [x0, y0, x1, y1]: three in the left half, and the same three in the right half.
const LEFT = [[4.9, 1.4, 5.5, 3.2], [4.9, 5.8, 5.5, 7.6], [6.6, 3.9, 7.2, 5.1]];
export const WALLS = [...LEFT, ...LEFT.map(([x0, y0, x1, y1]) => [W - x1, y0, W - x0, y1])];

// ---------- the runners: also for Chor Police and Brick Relay ----------

// A runner's radius in units, with the team's band: bigger when few play.
export const sizeOf = (n) => (n <= 4 ? 0.5 : n <= 8 ? 0.44 : 0.4);

// The runners at the start: each team in a row down its own end, x units from it, facing the middle. A team of
// eight or more stands in two rows. The smaller team is a little quicker (edge). more: what else a runner has.
export function lineUp(sides, x, more) {
  const r = sizeOf(sides.length);
  return sides.map((side, who) => {
    const mates = membersOf(sides, side), i = mates.indexOf(who), rows = mates.length > 7 ? 2 : 1;
    const px = x + (i % rows) * r * 2.4, py = (H * (Math.floor(i / rows) + 1)) / (Math.ceil(mates.length / rows) + 1);
    return body(side ? W - px : px, py, r, { side, fx: side ? -1 : 1, fy: 0, dashAt: -DASH_WAIT, edge: edgeOf(sides, side), ...more });
  });
}

// The stick of runner `who`, x and y from -1 to 1. False, and nothing changes, unless it is two numbers.
export const stick = (s, who, x, y) => steer(s.men[who], x, y);

// A dash starts: a short burst the way the runner faces. False while the last one still has its wait.
export function burst(s, b) {
  if (!b || s.t - b.dashAt < DASH_WAIT) return false;
  b.dashAt = s.t;
  return true;
}

// Is the runner in a dash? time: seconds from its start that still count.
export const dashing = (s, b, time = DASH_TIME) => s.t - b.dashAt < time;

// One step of a runner: a dash runs straight the way it faces; otherwise the stick turns and moves it.
export function move(s, b, dt, speed = SPEED) {
  if (dashing(s, b)) {
    b.vx = b.fx * speed * b.edge * DASH;
    b.vy = b.fy * speed * b.edge * DASH;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    return;
  }
  const tilt = Math.hypot(b.sx, b.sy);
  if (tilt > 0.15) { b.fx = b.sx / tilt; b.fy = b.sy / tilt; }
  walk(b, dt, speed * b.edge);
}

// Is a runner at a block [x0, y0, x1, y1]? reach: from how far off the touch works.
export const near = (b, [x0, y0, x1, y1], reach = 0.1) => Math.hypot(b.x - Math.max(x0, Math.min(b.x, x1)), b.y - Math.max(y0, Math.min(b.y, y1))) < b.r + reach;

// ---------- Flag Dash ----------

export function newMatch(sides, goal = GOAL, time = TIME) {
  return {
    t: 0, sides, goal, time, score: [0, 0],
    carrier: [-1, -1], // who has the flag of side 0 and of side 1; -1: it stands in its base
    men: lineUp(sides, START, { held: 0, caps: 0, tags: 0 }), // held: seconds this runner still stands at the base
  };
}

// The middle of a side's base, where its flag stands.
export const baseOf = (side) => [side ? W - BASE_X : BASE_X, H / 2];
const inBase = (b, side) => Math.hypot(b.x - baseOf(side)[0], b.y - H / 2) < BASE;

// Can this runner be tagged? Only in the other team's half, and not inside the other team's base circle: there
// an attacker is safe, so a guard who sits on the flag does not shut the game.
export const exposed = (b) => !(b.held > 0) && (b.side ? b.x < W / 2 : b.x > W / 2) && !inBase(b, 1 - b.side);

// The Dash button. False for a runner who stands at the base, or whose last dash still has its wait.
export function dash(s, who) {
  const b = s.men[who];
  return !!b && !(b.held > 0) && burst(s, b);
}

// A runner whose phone has dropped out lets go of the flag: it goes home, so it is never stuck with them.
export function letGo(s, who) {
  s.carrier = s.carrier.map((by) => (by === who ? -1 : by));
}

// One step. Returns { took: [who took a flag], tagged: [[who, by whom]], scored: [who brought a flag home] }.
export function step(s, dt) {
  s.t += dt;
  const out = { took: [], tagged: [], scored: [] }, n = s.men.length, hit = new Map();
  for (const b of s.men) {
    if (b.held > 0) b.held = Math.max(0, b.held - dt);
    else move(s, b, dt);
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = s.men[i], b = s.men[j];
      if (a.held > 0 || b.held > 0) continue; // a runner who stands at the base tags nobody and is in nobody's way
      if (a.side !== b.side && touching(a, b, REACH)) { // two who meet on the line, each in the other's half, both go home
        if (exposed(a) && !hit.has(i)) hit.set(i, j);
        if (exposed(b) && !hit.has(j)) hit.set(j, i);
      }
      apart(a, b);
    }
  }
  for (const [who, by] of hit) {
    const b = s.men[who], [x, y] = baseOf(b.side);
    if (s.carrier[1 - b.side] === who) s.carrier[1 - b.side] = -1; // the flag they carried goes home at once
    Object.assign(b, { x: x + Math.cos(who * TURN) * RING, y: y + Math.sin(who * TURN) * RING, vx: 0, vy: 0, held: HOLD, dashAt: -DASH_WAIT });
    s.men[by].tags++;
    out.tagged.push([who, by]);
  }
  s.men.forEach((b, who) => {
    if (b.held > 0) return;
    for (const wall of WALLS) outOf(b, wall);
    keepIn(b, 0, 0, W, H);
    const foe = 1 - b.side, [x, y] = baseOf(foe);
    if (s.carrier[foe] < 0 && Math.hypot(b.x - x, b.y - y) < b.r + FLAG) { s.carrier[foe] = who; out.took.push(who); }
    else if (s.carrier[foe] === who && inBase(b, b.side)) { s.carrier[foe] = -1; s.score[b.side]++; b.caps++; out.scored.push(who); }
  });
  return out;
}

// The match is over: a team has its captures, or the time is up.
export const over = (s) => Math.max(...s.score) >= s.goal || s.t >= s.time;

// The final order as groups of players: the team with more captures, then the other; level, everyone shares.
export const order = (s) => teamOrder(s.men.map((_, who) => who), s.sides, s.score);
