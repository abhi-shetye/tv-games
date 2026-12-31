// Two teams, as every team game sees them. A player picks a team on their phone in the lobby (kit/room.js keeps
// it). A game played in teams gets ctx.sides: one 0 or 1 for each of ctx.players, in the same order; a game where
// it is everyone for themselves gets ctx.sides = null. No DOM in here, so Node can test it.
import { namesText } from './pieces.js';

export const TEAMS = ['Cream team', 'Red team']; // 0 wears a cream band; 1 a red band with a broken edge
export const SHORT = ['Cream', 'Red'];

// The sides for one game, from the teams its players chose. Any split is fine while both sides have a player;
// when one side is empty the players go cream, red, cream, red in seat order.
export function fairSides(teams) {
  const sides = teams.map((t) => (t === 1 ? 1 : 0));
  return sides.includes(0) && sides.includes(1) ? sides : sides.map((_, i) => i % 2);
}

// The players of one side, as positions in ctx.players.
export const membersOf = (sides, side) => sides.flatMap((s, i) => (s === side ? [i] : []));

// How much quicker the smaller side is, so that uneven teams are fair: 1 for the bigger side and for equal
// sides, 1.1 for a side one player short, and so on up to 1.3. A game multiplies its speed (or its pull) by this.
export function edgeOf(sides, side) {
  const mine = sides.filter((s) => s === side).length, theirs = sides.length - mine;
  return !mine || mine >= theirs ? 1 : Math.min(1.3, 1 + 0.1 * (theirs - mine));
}

// A team result as the ranking that ctx.end() and rounds() want: groups of ids, best first.
// score: [cream, red], higher is better. Equal scores share the place.
export function teamOrder(ids, sides, score) {
  if (score[0] === score[1]) return [[...ids]];
  const win = score[0] > score[1] ? 0 : 1;
  return [ids.filter((_, i) => sides[i] === win), ids.filter((_, i) => sides[i] !== win)];
}

// The side that won, for the results: sides is { playerId: side } and top the ids of the ranking's first group.
// null when the game had no teams, or when that group is not the players of one side (a draw, say).
export const winnerSide = (sides, top) => (sides && top.length && top.every((id) => sides[id] === sides[top[0]]) ? sides[top[0]] ?? null : null);

// The names of player i's team-mates, for that player's phone.
export const matesOf = (players, sides, i) => players.filter((_, k) => k !== i && sides[k] === sides[i]).map((p) => p.name);

// The line a phone shows about its team: "You are in the Cream team with Asha and Ben."
export const teamLine = (side, mates = []) => `You are in the ${TEAMS[side] ?? TEAMS[0]}${mates.length ? ` with ${namesText(mates.map(String))}` : ''}.`;
