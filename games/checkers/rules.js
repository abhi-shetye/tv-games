// Checkers (draughts): move on a slant, jump to capture, and a capture must be taken.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).

export const QUIET_LIMIT = 80; // turns in a row without a capture before the game is a draw (40 each)
const rowOf = (i) => Math.floor(i / 8);
export const dark = (i) => (rowOf(i) + (i % 8)) % 2 === 1;

// cells[row * 8 + col]: null or { who, king }. Player 0 starts at the bottom (rows 5 to 7), moves up and goes first.
export function newGame() {
  const cells = Array(64).fill(null);
  for (let i = 0; i < 64; i++) {
    if (!dark(i)) continue;
    if (rowOf(i) < 3) cells[i] = { who: 1, king: false };
    if (rowOf(i) > 4) cells[i] = { who: 0, king: false };
  }
  return { cells, turn: 0, chain: null, quiet: 0, over: false, winner: null };
}

const dirs = (p) => (p.king ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : p.who === 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function reach(cells, i, jump) {
  const p = cells[i], r = rowOf(i), c = i % 8, out = [];
  for (const [dr, dc] of dirs(p)) {
    const r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
    if (!jump) { if (on(r1, c1) && !cells[r1 * 8 + c1]) out.push({ to: r1 * 8 + c1 }); continue; }
    const mid = on(r2, c2) ? cells[r1 * 8 + c1] : null;
    if (mid && mid.who !== p.who && !cells[r2 * 8 + c2]) out.push({ to: r2 * 8 + c2, over: r1 * 8 + c1 });
  }
  return out;
}

// Every move the player to move may make: [[from, [{ to, over }]], ...]. When a capture is there, only captures
// are allowed; in the middle of a run of jumps only the jumping piece may move.
export function moves(s) {
  if (s.over) return [];
  const mine = s.chain != null ? [s.chain] : s.cells.map((p, i) => (p && p.who === s.turn ? i : -1)).filter((i) => i >= 0);
  const pick = (jump) => mine.map((i) => [i, reach(s.cells, i, jump)]).filter(([, m]) => m.length);
  const jumps = pick(true);
  return jumps.length || s.chain != null ? jumps : pick(false);
}

function settle(s, mover) {
  if (!moves(s).length) { s.over = true; s.winner = mover; } // the other player has no piece or no move left
  else if (s.quiet >= QUIET_LIMIT) { s.over = true; s.winner = null; }
}

// Returns null when the move is not allowed, else { captured, crowned, again }: again means the same piece must jump on.
export function move(s, who, from, to) {
  if (s.over || who !== s.turn) return null;
  const m = moves(s).find(([f]) => f === from)?.[1].find((x) => x.to === to);
  if (!m) return null;
  const p = s.cells[from], captured = m.over != null;
  s.cells[to] = p;
  s.cells[from] = null;
  if (captured) s.cells[m.over] = null;
  const crowned = !p.king && rowOf(to) === (p.who === 0 ? 0 : 7);
  if (crowned) p.king = true;
  s.quiet = captured ? 0 : s.quiet + 1;
  const again = captured && !crowned && reach(s.cells, to, true).length > 0; // a piece that is crowned stops there
  s.chain = again ? to : null;
  if (!again) { s.turn = 1 - who; settle(s, who); }
  return { captured, crowned, again };
}

// The host skips a player who is not there.
export function pass(s) {
  if (s.over) return;
  const mover = s.turn;
  s.chain = null;
  s.turn = 1 - mover;
  settle(s, mover);
}

export const count = (s) => [0, 1].map((who) => s.cells.filter((p) => p && p.who === who).length);
