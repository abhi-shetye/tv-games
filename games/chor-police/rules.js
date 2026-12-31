// Chor Police: robbers and police for two teams, in two halves. In the first half the Cream team (side 0) robs
// and the Red team (side 1) is the police; then they swap. The field is 16 by 9. The robbers' hideout is the strip
// at their own end, the jail stands in the middle and the bank, in its yard, at the other end. A robber touches
// the bank to take a bag and carries it into the hideout: one loot. A police touch sends a robber to jail. The
// police cannot enter the hideout or the yard, so they must catch the robbers on the open floor between the two.
// No DOM and no timers, so Node can test it (test/v9-b.test.js). The runners are those of Flag Dash.
import { keepIn, touching, apart, outOf } from '../../kit/field.js';
import { teamOrder } from '../../kit/teams.js';
import { W, H, SPEED, lineUp, burst, move, near } from '../flag-dash/rules.js';

export { W, H, DASH_WAIT, stick } from '../flag-dash/rules.js';
export const HALF = 75; // seconds: one half
export const REST = 3; // seconds: half time, when everyone stands at their new places
export const HIDE = 1.7; // units: how deep the hideout is, from the robbers' own end
export const JAIL = [6.8, 3.3, 9.2, 5.7]; // the jail as [x0, y0, x1, y1]
const BANK = [12.6, 3.3, 14.2, 5.7]; // the bank while the Cream team robs; it is at the other end in the second half
const YARD = 1.1; // units: the yard round the bank, from the bank's walls; it runs on to the end of the field
const CARRY = 0.85; // a robber with a bag runs at this share of the speed
export const POLICE = 0.9; // the police run at this share: a robber with free hands can get away from them, a robber with a bag cannot
const START = 0.85, GUARD = 5.2; // units from a team's own end to where it lines up: the robbers in their hideout, the police in front of the yard
const REACH = 0.05; // units: a tag works from this far off
const CELL = 0.74; // units: from one place in the jail to the next

export function newMatch(sides, half = HALF, rest = REST) {
  return {
    t: 0, sides, half, rest, loot: [0, 0], done: false,
    part: 0, // which half it is, and also the side that robs in it
    left: half, // seconds left in this half
    wait: 0, // seconds of half time still to go
    men: places(sides, 0, { bag: false, jailed: false, bags: 0, catches: 0 }),
  };
}

// Where everyone lines up when side `part` robs.
function places(sides, part, more) {
  const robbers = lineUp(sides, START, more), police = lineUp(sides, GUARD, more);
  return sides.map((side, who) => (side === part ? robbers : police)[who]);
}

export const isRobber = (s, who) => s.sides[who] === s.part;
export const bankOf = (s) => (s.part ? [W - BANK[2], BANK[1], W - BANK[0], BANK[3]] : BANK);
// The yard round the bank, as [x0, y0, x1, y1].
export const yardOf = (s) => (s.part ? [0, BANK[1] - YARD, W - BANK[0] + YARD, BANK[3] + YARD] : [BANK[0] - YARD, BANK[1] - YARD, W, BANK[3] + YARD]);
// Is a runner's middle inside the hideout, or inside the yard? The police cannot get in, and a robber in there cannot be tagged.
export const inHide = (s, b) => (s.part ? b.x > W - HIDE : b.x < HIDE);
export const inYard = (s, b) => { const [x0, y0, x1, y1] = yardOf(s); return b.x > x0 && b.x < x1 && b.y > y0 && b.y < y1; };

// The Dash button. False for a robber in jail, at half time, or while the last dash still has its wait.
export function dash(s, who) {
  const b = s.men[who];
  return !!b && !b.jailed && !(s.wait > 0) && !s.done && burst(s, b);
}

// One step. Returns { took: [who took a bag], home: [who brought one home], caught: [[robber, by whom]],
// freed: who let the robbers out or -1, half: this half has just ended }.
export function step(s, dt) {
  s.t += dt;
  const out = { took: [], home: [], caught: [], freed: -1, half: false }, n = s.men.length, hit = new Map();
  if (s.done) return out;
  if (s.wait > 0) { s.wait = Math.max(0, s.wait - dt); return out; }
  s.left -= dt;
  for (const b of s.men) if (!b.jailed) move(s, b, dt, SPEED * (b.side !== s.part ? POLICE : b.bag ? CARRY : 1));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = s.men[i], b = s.men[j];
      if (a.jailed || b.jailed) continue;
      if (a.side !== b.side && touching(a, b, REACH)) {
        const [who, by] = a.side === s.part ? [i, j] : [j, i];
        if (!inHide(s, s.men[who]) && !inYard(s, s.men[who]) && !hit.has(who)) hit.set(who, by);
      }
      apart(a, b);
    }
  }
  for (const [who, by] of hit) { // into the jail, and the bag goes back
    const slot = s.men.filter((b) => b.jailed).length % 9;
    Object.assign(s.men[who], { jailed: true, bag: false, vx: 0, vy: 0, x: W / 2 + ((slot % 3) - 1) * CELL, y: H / 2 + (Math.floor(slot / 3) - 1) * CELL });
    s.men[by].catches++;
    out.caught.push([who, by]);
  }
  const bank = bankOf(s), yard = yardOf(s);
  s.men.forEach((b, who) => {
    if (b.jailed) return;
    outOf(b, JAIL);
    if (b.side !== s.part) { // the police stay out of the yard and out of the hideout
      outOf(b, yard);
      keepIn(b, s.part ? 0 : HIDE, 0, s.part ? W - HIDE : W, H);
      return;
    }
    outOf(b, bank);
    keepIn(b, 0, 0, W, H);
    if (!b.bag && near(b, bank)) { b.bag = true; out.took.push(who); }
    else if (b.bag && inHide(s, b)) { b.bag = false; b.bags++; s.loot[b.side]++; out.home.push(who); }
    if (out.freed < 0 && near(b, JAIL) && s.men.some((m) => m.jailed)) out.freed = who;
  });
  if (out.freed >= 0) { // everyone out: they are back in the hideout at once
    const home = places(s.sides, s.part);
    s.men.forEach((b, who) => { if (b.jailed) Object.assign(b, { jailed: false, x: home[who].x, y: home[who].y }); });
  }
  if (s.left > 0 && s.men.some((b) => b.side === s.part && !b.jailed)) return out;
  out.half = true; // the time is up, or every robber is in jail
  if (s.part) { s.done = true; return out; }
  Object.assign(s, { part: 1, left: s.half, wait: s.rest });
  places(s.sides, 1).forEach((fresh, who) => Object.assign(s.men[who], fresh, { sx: s.men[who].sx, sy: s.men[who].sy, bag: false, jailed: false })); // a stick that is held stays held
  return out;
}

export const over = (s) => s.done;

// The final order as groups of players: the team with more loot, then the other; level, everyone shares.
export const order = (s) => teamOrder(s.men.map((_, who) => who), s.sides, s.loot);
