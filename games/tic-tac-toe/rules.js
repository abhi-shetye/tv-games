// Tic Tac Toe: three in a row wins a round, and a match is the best of five rounds.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

// cells: nine squares, each null, 0 or 1 (the player's number). first: who opens this round.
export function newMatch(rounds = 5) {
  return { cells: Array(9).fill(null), turn: 0, first: 0, wins: [0, 0], round: 1, rounds, done: false };
}

export const winLine = (cells) => LINES.find(([a, b, c]) => cells[a] != null && cells[a] === cells[b] && cells[a] === cells[c]) ?? null;

// Player `who` marks square i. Returns null when that is not allowed, else { line } (a win), { draw: true } or {}.
export function play(m, who, i) {
  if (m.done || who !== m.turn || !Number.isInteger(i) || i < 0 || i > 8 || m.cells[i] != null) return null;
  m.cells[i] = who;
  const line = winLine(m.cells);
  if (line) { m.wins[who]++; m.done = true; return { line }; }
  if (m.cells.every((v) => v != null)) { m.done = true; return { draw: true }; }
  m.turn = 1 - m.turn;
  return {};
}

// The match is over when someone has most of the rounds, or all of them are played.
export const matchOver = (m) => m.done && (m.round >= m.rounds || m.wins.some((w) => w > m.rounds / 2));

// Start the next round. The other player opens it.
export function nextRound(m) {
  m.cells = Array(9).fill(null);
  m.first = 1 - m.first;
  m.turn = m.first;
  m.round++;
  m.done = false;
}
