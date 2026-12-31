// Guard the King: each round every team has one king (the players take turns): slow, with no dash. The others
// are guards: discs that bump, with a dash that shoves. A guard who touches the other team's king wins the round
// for the team. Nobody touched when the time is up: the round is shared.
// A team of one has a king who is also its guard: as quick as a guard, with the dash, and their touch counts.
// The floor and the discs are those of Hold the Hill. No DOM and no timers, so Node can test it (test/v9-d.test.js).
import { body, steer, keepIn, touching } from '../../kit/field.js';
import { edgeOf, membersOf, teamOrder } from '../../kit/teams.js';
import { FLOOR, DASH_WAIT, sizeOf, drive, dash, bumpAll } from '../hold-the-hill/rules.js';

export { FLOOR, DASH_WAIT };
export const LIMIT = 45; // seconds: then the round is shared
const KING = 0.6; // a king's share of a guard's push (and so of the speed)
const TOUCH = 0.03; // units between the edges: closer than this is a touch
const KING_AT = 1.2, GUARDS_AT = 4; // units from a team's own end wall to its king and to its line of guards

// sides: 0 or 1 for each player. round: 1, 2, ... (it picks the kings). The Cream team starts at the left end.
export function newRound(sides, round = 1, limit = LIMIT) {
  const r = sizeOf(sides.length), [x0, y0, x1, y1] = FLOOR;
  const teams = [0, 1].map((side) => membersOf(sides, side)), kings = teams.map((team) => team[(round - 1) % team.length]);
  const men = sides.map((side, who) => {
    const king = who === kings[side], alone = teams[side].length === 1, guards = teams[side].filter((i) => i !== kings[side]);
    const from = king ? KING_AT : GUARDS_AT, y = king ? (y0 + y1) / 2 : y0 + ((guards.indexOf(who) + 0.5) * (y1 - y0)) / guards.length;
    return body(side ? x1 - from : x0 + from, y, r, { side, king, guard: !king || alone, power: (king && !alone ? KING : 1) * edgeOf(sides, side), dashAt: -99 });
  });
  return { sides, kings, limit, t: 0, men, over: false, winners: [] }; // winners: the sides whose guard touched the other king
}

// What a player is this round: 'king', 'guard' or 'both' (the only player of a team).
export const roleOf = (s, who) => (!s.men[who].king ? 'guard' : s.men[who].guard ? 'both' : 'king');

// The stick of a player: x and y from -1 to 1. False for anything else.
export const move = (s, who, x, y) => steer(s.men[who], x, y);
// A guard's dash. False when it cannot be: a king, too soon after the last one, no way to go, or the round is over.
export const shove = (s, who) => !s.over && !!s.men[who]?.guard && dash(s.men[who], s.t);

// One step. Returns { bumps: [[who, who], ...], touched: [[guard, king], ...] }; a touch ends the round.
export function step(s, dt) {
  const ev = { bumps: [], touched: [] };
  if (s.over) return ev;
  s.t += dt;
  for (const m of s.men) drive(m, dt, m.power);
  s.men.forEach((m, who) => {
    const king = s.kings[1 - m.side];
    if (m.guard && touching(m, s.men[king], TOUCH)) ev.touched.push([who, king]);
  });
  ev.bumps = bumpAll(s.men);
  for (const m of s.men) keepIn(m, ...FLOOR);
  s.winners = [...new Set(ev.touched.map(([who]) => s.sides[who]))];
  s.over = ev.touched.length > 0 || s.t >= s.limit;
  return ev;
}

// The order of the round as groups of players: the team whose guard touched the king, then the other. Nobody
// touched, or both kings touched at once: one group of everyone.
export const order = (s) => teamOrder(s.sides.map((_, i) => i), s.sides, [0, 1].map((side) => +s.winners.includes(side)));
