// Dots and Boxes: draw one line between two dots. Close a box and it is yours, and you draw again.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).

// A board of n x n boxes. Lines across: h[r * n + c] for r = 0..n and c = 0..n-1 (the top of box r,c, or the
// bottom of the last row). Lines down: v[r * (n + 1) + c] for r = 0..n-1 and c = 0..n (the left of box r,c).
// Each line is null or the number of the player who drew it. boxes[r * n + c] is null or its owner.
export function newGame(players, n) {
  return {
    n, h: Array((n + 1) * n).fill(null), v: Array(n * (n + 1)).fill(null), boxes: Array(n * n).fill(null),
    turn: 0, score: Array(players).fill(0), left: 2 * n * (n + 1), over: false,
  };
}

const closed = (s, r, c) => s.h[r * s.n + c] != null && s.h[(r + 1) * s.n + c] != null && s.v[r * (s.n + 1) + c] != null && s.v[r * (s.n + 1) + c + 1] != null;

// Player `who` draws line i of kind 'h' or 'v'. Returns null when that is not allowed, else { made }: how many boxes it closed.
export function draw(s, who, kind, i) {
  const lines = kind === 'h' ? s.h : kind === 'v' ? s.v : null;
  if (s.over || who !== s.turn || !lines || !Number.isInteger(i) || i < 0 || i >= lines.length || lines[i] != null) return null;
  lines[i] = who;
  s.left--;
  const n = s.n;
  const r = Math.floor(i / (kind === 'h' ? n : n + 1)), c = i % (kind === 'h' ? n : n + 1);
  const beside = kind === 'h' ? [[r - 1, c], [r, c]] : [[r, c - 1], [r, c]]; // the boxes on the two sides of the line
  let made = 0;
  for (const [br, bc] of beside) {
    if (br < 0 || br >= n || bc < 0 || bc >= n || s.boxes[br * n + bc] != null || !closed(s, br, bc)) continue;
    s.boxes[br * n + bc] = who;
    made++;
  }
  s.score[who] += made;
  if (s.left === 0) s.over = true;
  else if (!made) s.turn = (s.turn + 1) % s.score.length;
  return { made };
}

export const pass = (s) => { s.turn = (s.turn + 1) % s.score.length; };
