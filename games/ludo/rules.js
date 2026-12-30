// Ludo, the traditional cross-and-circle race game. Pure rules and board shape: no DOM, no timers,
// so Node can test them (test/games.test.js).
//
// Each player has four pieces. A piece's position is its "step":
//   -1 = in the yard, 0 = on the player's start square, 1..50 = around the loop,
//   51..55 = the player's home column, 56 = home.
// Roll a six to leave the yard. Landing on a rival sends it back to its yard, except on a safe square.
// A piece needs the exact roll to get home. A six rolls again, but a third six in a row loses the turn.
// The first player with all four pieces home wins.

export const HOME = 56;
// Safe squares on the 52-square loop: the four start squares and the square eight steps after each.
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// Players sit at corners of the board. Corner q starts on loop square 13 * q. Two players sit opposite each other.
export function newGame(players) {
  const corners = players === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, players);
  return { corners, pieces: corners.map(() => [-1, -1, -1, -1]), turn: 0, sixes: 0 };
}

// The loop square under a piece, or null when it is in the yard, the home column or home.
export const squareOf = (corner, step) => (step >= 0 && step <= 50 ? (corner * 13 + step) % 52 : null);

// Where a piece on `step` lands with this roll, or null when it cannot move.
export function target(step, roll) {
  if (step === HOME) return null;
  if (step < 0) return roll === 6 ? 0 : null;
  return step + roll <= HOME ? step + roll : null;
}

// The pieces the player to move may move. Pieces on the same step are offered once.
export function legalMoves(s, roll) {
  const seen = new Set(), out = [];
  s.pieces[s.turn].forEach((step, piece) => {
    if (target(step, roll) == null || seen.has(step)) return;
    seen.add(step);
    out.push(piece);
  });
  return out;
}

// Rival pieces that a piece of `player` would send back by landing on step `to`.
export function hitsAt(s, player, to) {
  const square = squareOf(s.corners[player], to);
  if (square == null || SAFE.has(square)) return [];
  const hits = [];
  s.pieces.forEach((steps, p) => {
    if (p === player) return;
    steps.forEach((step, piece) => { if (squareOf(s.corners[p], step) === square) hits.push({ player: p, piece }); });
  });
  return hits;
}

// Move a piece of the player to move. Call it only with a piece from legalMoves().
export function move(s, piece, roll) {
  const from = s.pieces[s.turn][piece];
  const to = target(from, roll);
  const captured = hitsAt(s, s.turn, to);
  for (const hit of captured) s.pieces[hit.player][hit.piece] = -1;
  s.pieces[s.turn][piece] = to;
  return { from, to, captured, home: to === HOME };
}

export const won = (s, player) => s.pieces[player].every((step) => step === HOME);
export const forfeits = (s, roll) => roll === 6 && s.sixes === 2; // the third six in a row

// Call after a roll and its move (or after a roll with no move). Returns true when the same player rolls again.
export function endRoll(s, roll) {
  if (roll === 6 && s.sixes < 2) { s.sixes++; return true; }
  pass(s);
  return false;
}

export function pass(s) {
  s.sixes = 0;
  s.turn = (s.turn + 1) % s.pieces.length;
}

// How far a player has come, for ranking the players who did not win.
export const progress = (s, player) => s.pieces[player].reduce((sum, step) => sum + step + 1, 0);

// ---------- the board's shape, on a 15 x 15 grid ----------

// The 52 loop squares as [column, row], clockwise, starting at corner 0's start square.
export const TRACK = (() => {
  const out = [];
  const run = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) out.push([x + dx * i, y + dy * i]); };
  run(1, 6, 1, 0, 5); run(6, 5, 0, -1, 6); run(7, 0, 1, 0, 2);
  run(8, 1, 0, 1, 5); run(9, 6, 1, 0, 6); run(14, 7, 0, 1, 2);
  run(13, 8, -1, 0, 5); run(8, 9, 0, 1, 6); run(7, 14, -1, 0, 2);
  run(6, 13, 0, -1, 5); run(5, 8, -1, 0, 6); run(0, 7, 0, -1, 2);
  return out;
})();

// Corner 0 is the top left. The other corners are the same shape turned a quarter turn clockwise, q times.
export function turned([x, y], q) {
  for (let i = 0; i < q; i++) [x, y] = [15 - y, x];
  return [x, y];
}

export const YARD_SPOTS = [[2, 2], [4, 2], [2, 4], [4, 4]]; // corner 0's four resting places

// Where a piece sits: the centre point [x, y] on the grid.
export function spot(corner, step, piece) {
  if (step < 0) return turned(YARD_SPOTS[piece], corner);
  if (step <= 50) { const [c, r] = TRACK[squareOf(corner, step)]; return [c + 0.5, r + 0.5]; }
  return turned(step === HOME ? [6.6, 7.5] : [step - 49.5, 7.5], corner);
}
