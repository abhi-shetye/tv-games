// Reversi: trap a line of the other player's pieces between two of yours and they become yours.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).

const N = 8;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

// cells[row * 8 + col]: null, 0 or 1. Player 0 moves first.
export function newGame() {
  const cells = Array(N * N).fill(null);
  cells[27] = 1; cells[28] = 0; cells[35] = 0; cells[36] = 1;
  return { cells, turn: 0, over: false };
}

// The squares that turn over when `who` plays on square i. Empty when the move is not allowed.
export function flips(cells, who, i) {
  if (!Number.isInteger(i) || i < 0 || i >= N * N || cells[i] != null) return [];
  const r = Math.floor(i / N), c = i % N, out = [];
  for (const [dr, dc] of DIRS) {
    const run = [];
    for (let rr = r + dr, cc = c + dc; rr >= 0 && rr < N && cc >= 0 && cc < N; rr += dr, cc += dc) {
      const v = cells[rr * N + cc];
      if (v == null) break;
      if (v === who) { out.push(...run); break; }
      run.push(rr * N + cc);
    }
  }
  return out;
}

export const moves = (cells, who) => cells.map((_, i) => i).filter((i) => flips(cells, who, i).length);
export const count = (cells) => [0, 1].map((who) => cells.filter((v) => v === who).length);

// Player `who` plays on square i. Returns null when that is not allowed, else { flipped, passed }:
// passed is true when the other player has no move and `who` plays again. The game ends when neither can move.
export function play(s, who, i) {
  if (s.over || who !== s.turn) return null;
  const flipped = flips(s.cells, who, i);
  if (!flipped.length) return null;
  for (const k of [i, ...flipped]) s.cells[k] = who;
  const passed = !moves(s.cells, 1 - who).length;
  if (!passed) s.turn = 1 - who;
  else if (!moves(s.cells, who).length) s.over = true;
  return { flipped, passed: passed && !s.over };
}
