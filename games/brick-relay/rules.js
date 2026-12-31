// Brick Relay: two teams each build a tower. The field is 16 by 9; the pile of bricks stands in the middle and
// each team's tower site at its own end (the Cream team, side 0, on the left). Touch the pile to take a brick,
// touch your site to lay it. An enemy who dashes into a carrier knocks the brick to the floor, where anyone
// can pick it up. The pile keeps bricks for each team apart and makes a new one for each every few seconds, so
// a big team is no quicker at the pile than a small one.
// No DOM and no timers, so Node can test it (test/v9-b.test.js). The runners are those of Flag Dash.
import { body, keepIn, gap, touching, apart, outOf } from '../../kit/field.js';
import { teamOrder } from '../../kit/teams.js';
import { W, H, SPEED, lineUp, burst, dashing, move, near } from '../flag-dash/rules.js';

export { W, H, DASH_WAIT, stick } from '../flag-dash/rules.js';
export const GOAL = 12; // bricks in a tower that wins the match
export const TIME = 180; // seconds: then the taller tower wins
export const SUPPLY = 4; // seconds from one new brick for a team to the next
export const STOCK = 2; // most bricks the pile keeps ready for one team
export const PILE = [7.2, 3.7, 8.8, 5.3]; // the pile as [x0, y0, x1, y1]
export const SITES = [[0, 3.5, 1.6, 5.5], [W - 1.6, 3.5, W, 5.5]]; // the tower site of side 0 and of side 1
export const BRICK = 0.25; // units: the radius of a brick on the floor, for the touch
const CARRY = 0.9; // a runner with a brick runs at this share of the speed
const KNOCK = 0.4; // seconds from the start of a dash in which it knocks a brick down
const FLY = 0.9; // units: how far from its carrier a knocked brick lands, the way of the dash
const LOOSE = 0.5; // seconds a brick lies on the floor before anyone can pick it up
const REACH = 0.05; // units: a knock works from this far off
const START = 2.6; // units: from its own end to where a team lines up, in front of its site

export function newMatch(sides, goal = GOAL, time = TIME, supply = SUPPLY) {
  return {
    t: 0, sides, goal, time, supply, tower: [0, 0],
    stock: [STOCK, STOCK], // bricks ready on the pile for side 0 and for side 1
    next: [supply, supply], // seconds until the pile has one more for that side
    loose: [], // bricks on the floor: bodies with an age in seconds
    men: lineUp(sides, START, { brick: false, bricks: 0, knocks: 0 }),
  };
}

// The Dash button. False while the last dash still has its wait.
export const dash = (s, who) => burst(s, s.men[who]);

// One step. Returns { took: [who took a brick from the pile], laid: [who laid one], knocked: [[carrier, by whom]],
// picked: [who picked one up from the floor] }.
export function step(s, dt) {
  s.t += dt;
  const out = { took: [], laid: [], knocked: [], picked: [] }, n = s.men.length;
  for (const side of [0, 1]) { // the pile makes a new brick for a team while it has room for one
    if (s.stock[side] >= STOCK) continue;
    s.next[side] -= dt;
    if (s.next[side] <= 0) { s.stock[side]++; s.next[side] = s.supply; }
  }
  for (const b of s.men) move(s, b, dt, b.brick ? SPEED * CARRY : SPEED);
  const knock = (who, by) => { // the brick lands a little way off, the way the dash went
    const a = s.men[who], b = s.men[by], brick = body(a.x + b.fx * FLY, a.y + b.fy * FLY, BRICK, { age: 0 });
    for (const block of [PILE, ...SITES]) outOf(brick, block);
    keepIn(brick, 0, 0, W, H);
    a.brick = false;
    b.knocks++;
    s.loose.push(brick);
    out.knocked.push([who, by]);
  };
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = s.men[i], b = s.men[j];
      if (a.side !== b.side && touching(a, b, REACH)) {
        if (a.brick && dashing(s, b, KNOCK)) knock(i, j);
        if (b.brick && dashing(s, a, KNOCK)) knock(j, i);
      }
      apart(a, b);
    }
  }
  s.men.forEach((b, who) => {
    for (const block of [PILE, ...SITES]) outOf(b, block);
    keepIn(b, 0, 0, W, H);
    if (!b.brick && s.stock[b.side] > 0 && near(b, PILE)) { b.brick = true; s.stock[b.side]--; out.took.push(who); }
    else if (b.brick && s.tower[b.side] < s.goal && near(b, SITES[b.side])) { b.brick = false; b.bricks++; s.tower[b.side]++; out.laid.push(who); }
  });
  s.loose = s.loose.filter((brick) => { // a brick on the floor goes to the nearest runner with free hands who touches it
    brick.age += dt;
    if (brick.age < LOOSE) return true;
    const who = s.men.reduce((best, b, k) => (!b.brick && touching(b, brick) && (best < 0 || gap(b, brick) < gap(s.men[best], brick)) ? k : best), -1);
    if (who < 0) return true;
    s.men[who].brick = true;
    out.picked.push(who);
    return false;
  });
  return out;
}

// The match is over: a tower is built, or the time is up.
export const over = (s) => Math.max(...s.tower) >= s.goal || s.t >= s.time;

// The final order as groups of players: the team with the taller tower, then the other; level, everyone shares.
export const order = (s) => teamOrder(s.men.map((_, who) => who), s.sides, s.tower);
