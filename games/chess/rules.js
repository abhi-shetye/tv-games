// Chess: every rule of the moves (castling, taking in passing, promotion to a queen), check, mate and the draws.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js). The clocks live in tv.js.

// cells[row * 8 + col]: null or two letters, side 'w' | 'b' and kind 'p' 'n' 'b' 'r' 'q' 'k'.
// Row 0 is black's back row, so square 0 is a8 and square 63 is h1. Player 0 has white and moves first.
const SIDE = 'wb';
const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ALL = [...ROOK, ...BISHOP];
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const other = (side) => (side === 'w' ? 'b' : 'w');

export function newGame() {
  const cells = Array(64).fill(null);
  [...'rnbqkbnr'].forEach((kind, c) => { cells[c] = `b${kind}`; cells[8 + c] = 'bp'; cells[48 + c] = 'wp'; cells[56 + c] = `w${kind}`; });
  return { cells, turn: 0, castle: { wk: true, wq: true, bk: true, bq: true }, ep: null, quiet: 0, seen: {}, over: false, result: null };
}

// Does a piece of side `by` attack square sq?
export function attacked(cells, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const at = (rr, cc) => (on(rr, cc) ? cells[rr * 8 + cc] : null);
  const pr = by === 'w' ? r + 1 : r - 1; // a pawn of `by` on this row attacks sq
  if (at(pr, c - 1) === `${by}p` || at(pr, c + 1) === `${by}p`) return true;
  if (KNIGHT.some(([dr, dc]) => at(r + dr, c + dc) === `${by}n`)) return true;
  if (ALL.some(([dr, dc]) => at(r + dr, c + dc) === `${by}k`)) return true;
  const ray = (dirs, kinds) => dirs.some(([dr, dc]) => {
    for (let rr = r + dr, cc = c + dc; on(rr, cc); rr += dr, cc += dc) {
      const p = cells[rr * 8 + cc];
      if (p) return p[0] === by && kinds.includes(p[1]);
    }
    return false;
  });
  return ray(ROOK, 'rq') || ray(BISHOP, 'bq');
}

// The moves of the piece on square i, before asking whether they leave its own king in check.
function pseudo(s, i) {
  const cells = s.cells, me = cells[i][0], kind = cells[i][1], r = i >> 3, c = i & 7, out = [];
  const hop = (list) => { for (const [dr, dc] of list) if (on(r + dr, c + dc) && cells[(r + dr) * 8 + c + dc]?.[0] !== me) out.push({ to: (r + dr) * 8 + c + dc }); };
  const slide = (list) => {
    for (const [dr, dc] of list) {
      for (let rr = r + dr, cc = c + dc; on(rr, cc); rr += dr, cc += dc) {
        const t = cells[rr * 8 + cc];
        if (!t || t[0] !== me) out.push({ to: rr * 8 + cc });
        if (t) break;
      }
    }
  };
  if (kind === 'p') {
    const d = me === 'w' ? -1 : 1, promo = r + d === (me === 'w' ? 0 : 7);
    if (on(r + d, c) && !cells[(r + d) * 8 + c]) {
      out.push({ to: (r + d) * 8 + c, promo });
      if (r === (me === 'w' ? 6 : 1) && !cells[(r + 2 * d) * 8 + c]) out.push({ to: (r + 2 * d) * 8 + c, two: true });
    }
    for (const dc of [-1, 1]) {
      if (!on(r + d, c + dc)) continue;
      const to = (r + d) * 8 + c + dc, t = cells[to];
      if (t && t[0] !== me) out.push({ to, promo });
      else if (!t && to === s.ep) out.push({ to, ep: true });
    }
  } else if (kind === 'n') hop(KNIGHT);
  else if (kind === 'k') {
    hop(ALL);
    const row = me === 'w' ? 56 : 0, foe = other(me);
    if (i === row + 4 && !attacked(cells, i, foe)) { // castling: not out of check and not through it
      if (s.castle[`${me}k`] && cells[row + 7] === `${me}r` && !cells[row + 5] && !cells[row + 6] && !attacked(cells, row + 5, foe)) out.push({ to: row + 6, castle: 'k' });
      if (s.castle[`${me}q`] && cells[row] === `${me}r` && !cells[row + 1] && !cells[row + 2] && !cells[row + 3] && !attacked(cells, row + 3, foe)) out.push({ to: row + 2, castle: 'q' });
    }
  } else slide(kind === 'r' ? ROOK : kind === 'b' ? BISHOP : ALL);
  return out;
}

function applied(cells, from, m) {
  const next = cells.slice(), p = next[from];
  next[from] = null;
  next[m.to] = m.promo ? `${p[0]}q` : p; // ponytail: a pawn always becomes a queen; add a choice if anyone asks for a knight
  if (m.ep) next[(from >> 3) * 8 + (m.to & 7)] = null;
  if (m.castle) {
    const row = from - 4, [a, b] = m.castle === 'k' ? [row + 7, row + 5] : [row, row + 3];
    next[b] = next[a];
    next[a] = null;
  }
  return next;
}

export const inCheck = (cells, side) => attacked(cells, cells.indexOf(`${side}k`), other(side));
const legalFrom = (s, i) => pseudo(s, i).filter((m) => !inCheck(applied(s.cells, i, m), s.cells[i][0]));

// Every move the player to move may make: [[from, [{ to, ... }]], ...].
export function legal(s) {
  if (s.over) return [];
  const me = SIDE[s.turn];
  return s.cells.map((p, i) => (p && p[0] === me ? [i, legalFrom(s, i)] : null)).filter((x) => x && x[1].length);
}

// After a move: is the game over? Mate, stalemate, too few pieces to mate, 50 moves each without a pawn move
// or a capture, or the same position for the third time.
export function settle(s) {
  const end = (winner, why) => { s.over = true; s.result = { winner, why }; };
  if (!legal(s).length) return inCheck(s.cells, SIDE[s.turn]) ? end(1 - s.turn, 'mate') : end(null, 'stalemate');
  const rest = s.cells.filter((p) => p && p[1] !== 'k');
  if (!rest.length || (rest.length === 1 && 'nb'.includes(rest[0][1]))) return end(null, 'material');
  if (s.quiet >= 100) return end(null, 'fifty');
  const key = s.cells.map((p) => p || '-').join('') + s.turn + Object.values(s.castle).map(Number).join('') + s.ep;
  s.seen[key] = (s.seen[key] || 0) + 1;
  if (s.seen[key] >= 3) end(null, 'repeat');
}

// Returns null when the move is not allowed, else { kind, captured, castle, promo, check }.
export function move(s, who, from, to) {
  if (s.over || who !== s.turn || !Number.isInteger(from) || from < 0 || from > 63) return null;
  const me = SIDE[who], p = s.cells[from];
  if (!p || p[0] !== me) return null;
  const m = legalFrom(s, from).find((x) => x.to === to);
  if (!m) return null;
  const captured = m.ep ? 'p' : s.cells[to]?.[1] ?? null;
  s.cells = applied(s.cells, from, m);
  if (p[1] === 'k') s.castle[`${me}k`] = s.castle[`${me}q`] = false;
  for (const [sq, key] of [[56, 'wq'], [63, 'wk'], [0, 'bq'], [7, 'bk']]) if (from === sq || to === sq) s.castle[key] = false;
  s.ep = m.two ? (from + to) / 2 : null;
  s.quiet = p[1] === 'p' || captured ? 0 : s.quiet + 1;
  s.turn = 1 - who;
  settle(s);
  return { kind: p[1], captured, castle: m.castle ?? null, promo: !!m.promo, check: inCheck(s.cells, SIDE[s.turn]) };
}

// A clock ran out. The other player wins, unless only their king is left: then they cannot mate, and it is a draw.
export function flag(s, who) {
  if (s.over) return;
  const foe = SIDE[1 - who], bare = !s.cells.some((p) => p && p[0] === foe && p[1] !== 'k');
  s.over = true;
  s.result = { winner: bare ? null : 1 - who, why: 'time' };
}

export function resign(s, who) {
  if (s.over) return;
  s.over = true;
  s.result = { winner: 1 - who, why: 'resign' };
}
