// Tap Sprint in teams is a relay: each team's runners run one leg each, one after another. This file keeps who
// runs which leg and how far each team is; the strides themselves are in tv.js. No DOM and no timers, so Node
// can test it (test/v9-l1.test.js).
import { membersOf, teamOrder } from '../../kit/teams.js';

// sides: 0 or 1 for each player. Both teams run as many legs as the bigger team has runners; a team with fewer
// runners sends its runners round again. plan[side][leg] is the player who runs that leg; far[side] is how far
// that team is, in legs (2.5: half way down its third leg).
export function newRelay(sides) {
  const teams = [0, 1].map((side) => membersOf(sides, side)), legs = Math.max(teams[0].length, teams[1].length);
  return { sides, legs, plan: teams.map((team) => Array.from({ length: legs }, (_, leg) => team[leg % team.length])), far: [0, 0] };
}

// The player who runs for a side now; nobody (undefined) once the team is home.
export const runnerOf = (s, side) => s.plan[side][Math.floor(s.far[side])];

// A side's runner moves on by so many legs and stops where the leg ends. True when that ends the leg: the next
// runner takes over, or the team is home.
export function advance(s, side, by) {
  const leg = Math.floor(s.far[side]);
  if (leg >= s.legs || !(by > 0)) return false;
  s.far[side] = Math.min(leg + 1, s.far[side] + by);
  return s.far[side] === leg + 1;
}

// What a player does now: 'run', 'next' (their leg comes after this one), 'wait', or 'done' (no leg left).
export function jobOf(s, who) {
  const plan = s.plan[s.sides[who]], leg = Math.floor(s.far[s.sides[who]]);
  return plan[leg] === who ? 'run' : plan[leg + 1] === who ? 'next' : plan.indexOf(who, leg + 2) >= 0 ? 'wait' : 'done';
}

// Where a player is along the track, from 0 to 1: on their leg, at the start of the next leg they run, or where
// their last leg ended.
export function placeOf(s, who) {
  const side = s.sides[who], plan = s.plan[side], leg = Math.floor(s.far[side]);
  if (plan[leg] === who) return s.far[side] / s.legs;
  const next = plan.indexOf(who, leg + 1);
  return (next < 0 ? plan.lastIndexOf(who) + 1 : next) / s.legs;
}

// A team has run its last leg: the round is over.
export const home = (s) => s.far.some((far) => far >= s.legs);

// The order of the round as groups of players: the team that is further, then the other. Level, they share it.
export const order = (s) => teamOrder(s.sides.map((_, who) => who), s.sides, s.far);
