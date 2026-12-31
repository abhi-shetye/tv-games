// Bomb Maze: walk a grid of pillars and crates, put down a bomb, get out of the way. A blast runs along the
// row and the column; it breaks crates and takes out anyone it reaches. No DOM, no timers: Node can test it.
export { teamRound } from '../snake-arena/rules.js'; // in teams a round ends as it does for the snakes: when one team is left

export const COLS = 13, ROWS = 9;
export const FREE = 0, PILLAR = 1, CRATE = 2;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
const SPEED = 4.5; // squares a second
const FUSE = 2.2, BLAST = 0.45; // seconds a bomb waits, and seconds its blast stays
const START = [[0, 0], [COLS - 1, ROWS - 1], [COLS - 1, 0], [0, ROWS - 1]]; // one corner each

const at = (x, y) => y * COLS + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

// Pillars stand on every second square. Crates fill most of the rest, but never a corner or the squares beside it.
// Some crates hide a find: 'more' (carry one more bomb) or 'far' (the blast reaches one square further).
// sides (teams only): 0 or 1 for each player. The Cream team takes its corners first, then the Red team, so with
// four players the two of a team start in opposite corners.
export function newRound(players, rnd = Math.random, sides = null) {
  const seats = Array.from({ length: players }, (_, who) => who);
  if (sides) seats.sort((a, b) => sides[a] - sides[b]);
  const cells = Array(COLS * ROWS).fill(FREE), hidden = new Map();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (x % 2 && y % 2) { cells[at(x, y)] = PILLAR; continue; }
    if (START.some(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y) <= 1)) continue;
    if (rnd() < 0.72) { cells[at(x, y)] = CRATE; if (rnd() < 0.3) hidden.set(at(x, y), rnd() < 0.5 ? 'more' : 'far'); }
  }
  return {
    cells, hidden, finds: new Map(), bombs: [], blasts: [], t: 0,
    players: seats.map((_, who) => START[seats.indexOf(who)]).map(([x, y]) => ({ x, y, px: x, py: y, to: null, want: -1, owed: -1, alive: true, max: 1, range: 2 })),
  };
}

// A phone says which way to walk: 0 to 3, or -1 to stand still. A way that was asked for is owed one square, so
// a quick flick (walk, then stand, before the next step) still moves the player.
export function walk(s, who, d) {
  const p = s.players[who];
  if (!p || !Number.isInteger(d) || d < -1 || d > 3) return false;
  p.want = d;
  if (d >= 0) p.owed = d;
  return true;
}

// Put a bomb on the square you stand on. False when you carry no more, or one already lies there.
export function drop(s, who) {
  const p = s.players[who];
  if (!p || !p.alive) return false;
  const x = Math.round(p.px), y = Math.round(p.py);
  if (s.bombs.some((b) => b.x === x && b.y === y) || s.bombs.filter((b) => b.owner === who).length >= p.max) return false;
  s.bombs.push({ x, y, owner: who, range: p.range, fuse: FUSE });
  return true;
}

// The squares a bomb's blast covers: its own, then along each arm until a pillar, the edge, or the first crate.
export function reach(s, bomb) {
  const out = [at(bomb.x, bomb.y)];
  for (const [dx, dy] of DIRS) {
    for (let k = 1; k <= bomb.range; k++) {
      const x = bomb.x + dx * k, y = bomb.y + dy * k;
      if (!inside(x, y) || s.cells[at(x, y)] === PILLAR) break;
      out.push(at(x, y));
      if (s.cells[at(x, y)] === CRATE) break;
    }
  }
  return out;
}

// One step. Returns { died: [who, ...], boom: a bomb went off, got: [who, ...] picked up a find }.
export function step(s, dt) {
  s.t += dt;
  const out = { died: [], boom: false, got: [] };
  s.players.forEach((p, who) => {
    if (!p.alive) return;
    let left = SPEED * dt;
    while (left > 0) {
      if (!p.to) {
        const d = p.want >= 0 ? p.want : p.owed;
        p.owed = -1;
        if (d < 0) break;
        const x = p.x + DIRS[d][0], y = p.y + DIRS[d][1];
        if (!inside(x, y) || s.cells[at(x, y)] !== FREE || s.bombs.some((b) => b.x === x && b.y === y)) break;
        p.to = [x, y];
      }
      const dx = p.to[0] - p.px, dy = p.to[1] - p.py, far = Math.abs(dx) + Math.abs(dy), go = Math.min(far, left);
      p.px += Math.sign(dx) * go; p.py += Math.sign(dy) * go;
      left -= go;
      if (go < far) break;
      [p.x, p.y] = [p.px, p.py] = p.to; // arrived: any speed left goes into the next square
      p.to = null;
      const find = s.finds.get(at(p.x, p.y));
      if (find) { s.finds.delete(at(p.x, p.y)); if (find === 'more') p.max++; else p.range++; out.got.push(who); }
    }
  });
  for (const b of s.bombs) b.fuse -= dt;
  for (let again = true; again;) { // a blast that reaches another bomb sets it off at once
    again = false;
    for (const b of s.bombs.filter((bomb) => bomb.fuse <= 0)) {
      s.bombs.splice(s.bombs.indexOf(b), 1);
      const cells = reach(s, b);
      for (const i of cells) {
        if (s.cells[i] === CRATE) { s.cells[i] = FREE; if (s.hidden.has(i)) { s.finds.set(i, s.hidden.get(i)); s.hidden.delete(i); } }
        for (const other of s.bombs) if (at(other.x, other.y) === i) other.fuse = 0;
      }
      s.blasts.push({ cells, left: BLAST });
      out.boom = again = true;
    }
  }
  s.blasts = s.blasts.filter((blast) => (blast.left -= dt) > -dt); // a blast is deadly for the whole of its last step too
  const hot = new Set(s.blasts.flatMap((blast) => blast.cells));
  s.players.forEach((p, who) => {
    if (p.alive && hot.has(at(Math.round(p.px), Math.round(p.py)))) { p.alive = false; out.died.push(who); }
  });
  return out;
}
