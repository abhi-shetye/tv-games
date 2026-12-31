// Mills (Nine Men's Morris): place your pieces, then slide them along the lines. Three in a line is a mill,
// and a mill takes a piece from the other player.
// Pure rules: no DOM and no timers, so Node can test them (test/more-board.test.js).

// The 24 points as [column, row] on a lattice 7 by 7: three squares, one inside the other. They are numbered
// in reading order, so point 0 is the top left corner.
export const POINTS = [
  [0, 0], [3, 0], [6, 0],
  [1, 1], [3, 1], [5, 1],
  [2, 2], [3, 2], [4, 2],
  [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3],
  [2, 4], [3, 4], [4, 4],
  [1, 5], [3, 5], [5, 5],
  [0, 6], [3, 6], [6, 6],
];
// The 16 lines of three. Two points side by side in a line are neighbours.
export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
  [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
];
export const NEXT = POINTS.map((_, i) => LINES.flatMap(([a, b, c]) => (i === b ? [a, c] : i === a || i === c ? [b] : [])));

// cells[point]: null, 0 or 1. hand: the pieces each player has still to place. take: the player to move owes a
// capture. quiet counts the slides since the last mill. limit (for a short game) ends it after so many moves
// in all, and then the player with more pieces on the board wins.
export const newGame = ({ pieces = 9, quiet = 50, limit = 0 } = {}) => ({
  cells: Array(POINTS.length).fill(null), hand: [pieces, pieces], turn: 0, take: false, mill: null,
  quiet: 0, moves: 0, quietLimit: quiet, limit, over: false, winner: null, why: null,
});

const isPoint = (i) => Number.isInteger(i) && i >= 0 && i < POINTS.length;
const free = (cells) => cells.flatMap((v, i) => (v == null ? [i] : []));
export const count = (cells) => [0, 1].map((who) => cells.filter((v) => v === who).length);

// The mills that the piece on point i stands in.
const millsAt = (cells, i) => (cells[i] == null ? [] : LINES.filter((l) => l.includes(i) && l.every((k) => cells[k] === cells[i])));

// The pieces `who` may take: the other player's pieces outside a mill, or any of them when all stand in mills.
export function takable(cells, who) {
  const theirs = cells.flatMap((v, i) => (v === 1 - who ? [i] : []));
  const loose = theirs.filter((i) => !millsAt(cells, i).length);
  return loose.length ? loose : theirs;
}

// [[from, [to, ...]], ...] for every piece of `who` that can move. With three pieces left a piece may fly.
export function slides(cells, who) {
  const open = free(cells), fly = count(cells)[who] === 3;
  return cells.flatMap((v, i) => {
    if (v !== who) return [];
    const to = fly ? open : NEXT[i].filter((k) => cells[k] == null);
    return to.length ? [[i, to]] : [];
  });
}

// What the player to move must do now: take or place on one of `at`, or make one of `moves`.
export function options(s) {
  const who = s.turn;
  if (s.over) return { need: null, at: [], moves: [], fly: false };
  if (s.take) return { need: 'take', at: takable(s.cells, who), moves: [], fly: false };
  if (s.hand[who]) return { need: 'place', at: free(s.cells), moves: [], fly: false };
  return { need: 'move', at: [], moves: slides(s.cells, who), fly: count(s.cells)[who] === 3 };
}

function end(s, winner, why) {
  s.over = true;
  s.winner = winner;
  s.why = why;
}

// The turn goes to the other player. The game ends if they have too few pieces or no move, or if it has run too long.
function next(s) {
  const who = s.turn, rival = 1 - who, on = count(s.cells);
  s.take = false;
  s.turn = rival;
  if (on[rival] + s.hand[rival] < 3) end(s, who, 'few');
  else if (!s.hand[rival] && !slides(s.cells, rival).length) end(s, who, 'stuck');
  else if (s.quiet >= s.quietLimit) end(s, null, 'quiet');
  else if (s.limit && s.moves >= s.limit) end(s, on[0] === on[1] ? null : on[0] > on[1] ? 0 : 1, 'limit');
}

// A piece of `who` has just come to rest on point `at`. A new mill there earns a capture before the turn passes.
function settle(s, who, at, slid) {
  const made = millsAt(s.cells, at);
  s.moves++;
  s.mill = made.length ? made : null;
  s.quiet = made.length ? 0 : s.quiet + (slid ? 1 : 0);
  if (made.length && takable(s.cells, who).length) s.take = true;
  else next(s);
  return { mill: made.length > 0 };
}

// Each of these returns null when the move is not allowed.
export function place(s, who, at) {
  if (s.over || who !== s.turn || s.take || !s.hand[who] || !isPoint(at) || s.cells[at] != null) return null;
  s.cells[at] = who;
  s.hand[who]--;
  return settle(s, who, at, false);
}

export function move(s, who, from, to) {
  if (s.over || who !== s.turn || s.take || s.hand[who] || !isPoint(from) || !isPoint(to)) return null;
  if (!slides(s.cells, who).some(([f, list]) => f === from && list.includes(to))) return null;
  s.cells[from] = null;
  s.cells[to] = who;
  return settle(s, who, to, true);
}

export function take(s, who, at) {
  if (s.over || who !== s.turn || !s.take || !takable(s.cells, who).includes(at)) return null;
  s.cells[at] = null;
  next(s);
  return { taken: at };
}

// The host skipped this turn. A capture that was owed is lost.
export function pass(s) {
  if (s.over) return;
  s.mill = null;
  next(s);
}
