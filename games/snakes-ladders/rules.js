// Snakes and Ladders: roll, move, climb the ladders and slide down the snakes. First to the last square wins.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).

export const LAST = 100;
// [from, to]. The foot of a ladder lifts you; the head of a snake drops you. Edit these to change the board:
// no square may be both the start of one and the end of another.
export const LADDERS = [[3, 22], [8, 30], [17, 38], [28, 55], [36, 64], [51, 72], [61, 82], [71, 92]];
export const SNAKES = [[25, 6], [34, 12], [47, 26], [53, 31], [68, 45], [79, 58], [88, 49], [95, 66], [98, 77]];
const JUMP = new Map([...LADDERS, ...SNAKES]);

// at[i] is player i's square. Everyone starts on square 1. last: the winning square (the test game is shorter).
export const newGame = (n, last = LAST) => ({ at: Array(n).fill(1), turn: 0, winner: null, last });

// The player whose turn it is moves by `roll`. Reaching or passing the last square wins; a six rolls again.
// Returns { who, from, landed, to, jump: 'ladder' | 'snake' | null, again }.
export function move(s, roll) {
  const who = s.turn, from = s.at[who];
  const landed = Math.min(s.last, from + roll);
  const to = Math.min(s.last, landed < s.last && JUMP.has(landed) ? JUMP.get(landed) : landed);
  s.at[who] = to;
  if (to >= s.last) s.winner = who;
  const again = roll === 6 && s.winner == null;
  if (!again && s.winner == null) s.turn = (who + 1) % s.at.length;
  return { who, from, landed, to, jump: to > landed ? 'ladder' : to < landed ? 'snake' : null, again };
}

export const pass = (s) => { s.turn = (s.turn + 1) % s.at.length; };

// Where square n is on the board: [column, row from the top], each 0 to 9. The numbers run to and fro from the bottom left.
export function spot(n) {
  const k = n - 1, up = Math.floor(k / 10), along = k % 10;
  return [up % 2 ? 9 - along : along, 9 - up];
}
