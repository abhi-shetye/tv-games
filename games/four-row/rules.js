// Four in a Row: drop pieces into seven columns; four in a line, any way, wins.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).

export const COLS = 7, ROWS = 6;

// cells[row * COLS + col]: null, 0 or 1. Row 0 is the top.
export const newGame = () => ({ cells: Array(COLS * ROWS).fill(null), turn: 0, moves: 0, winner: null, line: null, over: false });

export const height = (s, col) => { let n = 0; for (let r = 0; r < ROWS; r++) if (s.cells[r * COLS + col] != null) n++; return n; };

// The four squares in a line through (r, c) that all hold `who`, or null.
function lineAt(cells, r, c, who) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const run = [r * COLS + c];
    for (const dir of [1, -1]) {
      for (let k = 1; k < 4; k++) {
        const rr = r + dr * k * dir, cc = c + dc * k * dir;
        if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || cells[rr * COLS + cc] !== who) break;
        run.push(rr * COLS + cc);
      }
    }
    if (run.length >= 4) return run;
  }
  return null;
}

// Player `who` drops a piece into a column. Returns null when that is not allowed, else the square it lands on.
export function drop(s, who, col) {
  if (s.over || who !== s.turn || !Number.isInteger(col) || col < 0 || col >= COLS) return null;
  const r = ROWS - 1 - height(s, col);
  if (r < 0) return null;
  s.cells[r * COLS + col] = who;
  s.moves++;
  s.line = lineAt(s.cells, r, col, who);
  if (s.line) { s.winner = who; s.over = true; }
  else if (s.moves === COLS * ROWS) s.over = true; // the board is full: a draw
  else s.turn = 1 - s.turn;
  return { r, c: col };
}
