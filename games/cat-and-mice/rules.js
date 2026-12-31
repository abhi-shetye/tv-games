// Cat and Mice: a maze on a grid. One player is the cat and the others are mice. The mice eat the cheese, which
// lies a few pieces at a time; the cat is a little faster and catches a mouse by touch. A mouse that eats catnip
// puts the cat to sleep. One square is 1 by 1. No DOM and no timers, so Node can test it (test/v9-j.test.js).
import { shuffle } from '../../kit/rules.js';

export const COLS = 15, ROWS = 8; // the maze, squares
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
export const MOUSE = 0.34, CAT = 0.42; // radii of the pieces, squares
export const MOUSE_SPEED = 4, CAT_SPEED = 4.6; // squares a second
export const CATCH = 0.6; // the cat catches a mouse nearer than this, squares (a wall is always a whole square away)
export const NAP = 3, FIRST_NAP = 1.5; // seconds the cat sleeps after catnip, and at the start of a round, so the mice get away
const ON_MAP = 2, ON_MAP_EACH = 0.5; // pieces of cheese that lie in the maze at once: so many, plus so many for each mouse (rounded down)
const STOCK = 2, STOCK_EACH = 4, QUICK_STOCK = 6; // pieces of cheese in a round: so many, plus so many for each piece that lies at once
const FAR = 4; // a new piece of cheese lands at least this many squares from every free mouse, when it can
const GAPS = 0.1; // every wall the maze builder left gets two chances this big to be knocked out as well
const LIMIT = 60, QUICK_LIMIT = 8; // seconds
const CAT_START = [7, 4], NIPS = [[3, 4], [11, 3]]; // the cat's square, and the two squares with catnip
const MICE_START = [[0, 0], [14, 7], [14, 0], [0, 7], [0, 4], [14, 3], [7, 0]]; // the mice start at the edge, far from the cat

export const onMap = (players) => ON_MAP + Math.floor((players - 1) * ON_MAP_EACH);
export const stockOf = (players) => STOCK + STOCK_EACH * onMap(players);

// May a piece step from square (x, y) the way d? The maze keeps its walls between squares:
// right[y][x] is a wall between (x, y) and (x + 1, y); down[y][x] between (x, y) and (x, y + 1).
export function open(maze, x, y, d) {
  if (d === 0) return y > 0 && !maze.down[y - 1][x];
  if (d === 1) return x < COLS - 1 && !maze.right[y][x];
  if (d === 2) return y < ROWS - 1 && !maze.down[y][x];
  return d === 3 && x > 0 && !maze.right[y][x - 1];
}

// A maze where every square can be reached and none is a dead end, so a mouse always has a way on.
export function newMaze(rnd = Math.random) {
  const maze = { right: Array.from({ length: ROWS }, () => Array(COLS - 1).fill(true)), down: Array.from({ length: ROWS - 1 }, () => Array(COLS).fill(true)) };
  const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const knock = (x, y, d) => { if (d % 2) maze.right[y][d === 1 ? x : x - 1] = false; else maze.down[d === 2 ? y : y - 1][x] = false; };
  const ways = (x, y) => [0, 1, 2, 3].filter((d) => inside(x + DIRS[d][0], y + DIRS[d][1]));
  const seen = new Set(['0,0']), stack = [[0, 0]];
  while (stack.length) { // one winding path through every square
    const [x, y] = stack[stack.length - 1];
    const d = shuffle(ways(x, y), rnd).find((way) => !seen.has(`${x + DIRS[way][0]},${y + DIRS[way][1]}`));
    if (d === undefined) { stack.pop(); continue; }
    knock(x, y, d);
    seen.add(`${x + DIRS[d][0]},${y + DIRS[d][1]}`);
    stack.push([x + DIRS[d][0], y + DIRS[d][1]]);
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { // open every dead end, and a few more walls
    const shut = shuffle(ways(x, y).filter((d) => !open(maze, x, y, d)), rnd);
    if (shut.length && ways(x, y).length - shut.length < 2) knock(x, y, shut.pop());
    for (const d of shut) if (rnd() < GAPS) knock(x, y, d);
  }
  return maze;
}

// One more piece of cheese from the stock, on a free square away from the mice.
function lay(s, rnd) {
  const taken = (x, y) => [...s.cheese, ...s.nips].some(([cx, cy]) => cx === x && cy === y);
  const squares = shuffle(Array.from({ length: COLS * ROWS }, (_, k) => [k % COLS, Math.floor(k / COLS)]), rnd).filter(([x, y]) => !taken(x, y));
  const mice = s.pieces.filter((p, who) => who !== s.cat && p.free);
  s.cheese.push(squares.find(([x, y]) => mice.every((p) => Math.abs(p.px - x) + Math.abs(p.py - y) >= FAR)) ?? squares[0]);
  s.stock--;
}

// A round: player `cat` is the cat, in the middle and asleep for a moment; the others are mice at the edge.
// A piece is { x, y: the square it is on or has left, px, py: where it is, to: the square it walks to or null,
// dir: the way it walks, want: the way its player asked for (-1: stand), free: not caught, cheese: pieces eaten }.
export function newRound(players, cat, quick = false, rnd = Math.random) {
  let mouse = 0;
  const s = {
    maze: newMaze(rnd), cat, t: 0, limit: quick ? QUICK_LIMIT : LIMIT, sleep: FIRST_NAP, caught: [], cheese: [], nips: NIPS.map((nip) => [...nip]),
    stock: quick ? QUICK_STOCK : stockOf(players), // pieces not yet in the maze
    pieces: Array.from({ length: players }, (_, who) => {
      const [x, y] = who === cat ? CAT_START : MICE_START[mouse++];
      return { x, y, px: x, py: y, to: null, dir: -1, want: -1, free: true, cheese: 0 };
    }),
  };
  while (s.cheese.length < onMap(players) && s.stock > 0) lay(s, rnd);
  return s;
}

export const cheeseLeft = (s) => s.stock + s.cheese.length;

// A phone says which way to go: 0 to 3, or -1 to stand at the next square. The piece keeps going that way, and
// a turn asked for early is taken at the first square where that way is open.
export function turn(s, who, d) {
  const p = s.pieces[who];
  if (!p || !Number.isInteger(d) || d < -1 || d > 3) return false;
  p.want = d;
  return true;
}

// One step. Returns { ate: [who, ...], nip: the mouse that ate catnip or -1, woke: the cat woke up,
// caught: [who, ...], done: the round is over }.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  const out = { ate: [], nip: -1, woke: false, caught: [], done: false };
  if (s.sleep > 0) { s.sleep = Math.max(0, s.sleep - dt); out.woke = s.sleep === 0; }
  s.pieces.forEach((p, who) => {
    const cat = who === s.cat;
    if (!p.free || (cat && s.sleep > 0)) return;
    let left = (cat ? CAT_SPEED : MOUSE_SPEED) * dt;
    while (left > 0) {
      if (p.to && p.want === (p.dir + 2) % 4) { [p.x, p.y, p.to] = [...p.to, [p.x, p.y]]; p.dir = p.want; } // about turn between two squares
      if (!p.to) {
        p.dir = p.want < 0 ? -1 : open(s.maze, p.x, p.y, p.want) ? p.want : p.dir >= 0 && open(s.maze, p.x, p.y, p.dir) ? p.dir : -1;
        if (p.dir < 0) break;
        p.to = [p.x + DIRS[p.dir][0], p.y + DIRS[p.dir][1]];
      }
      const dx = p.to[0] - p.px, dy = p.to[1] - p.py, far = Math.abs(dx) + Math.abs(dy), go = Math.min(far, left);
      p.px += Math.sign(dx) * go; p.py += Math.sign(dy) * go;
      left -= go;
      if (go < far) break;
      [p.x, p.y] = [p.px, p.py] = p.to; // arrived: any speed left goes into the next square
      p.to = null;
      if (cat) continue;
      const here = ([x, y]) => x === p.x && y === p.y, cheese = s.cheese.findIndex(here), nip = s.nips.findIndex(here);
      if (cheese >= 0) { s.cheese.splice(cheese, 1); p.cheese++; out.ate.push(who); if (s.stock > 0) lay(s, rnd); }
      if (nip >= 0) { s.nips.splice(nip, 1); s.sleep = NAP; out.nip = who; }
    }
  });
  const cat = s.pieces[s.cat];
  s.pieces.forEach((p, who) => {
    if (who === s.cat || !p.free || s.sleep > 0 || Math.hypot(p.px - cat.px, p.py - cat.py) >= CATCH) return;
    p.free = false;
    s.caught.push(who);
    out.caught.push(who);
  });
  out.done = s.t >= s.limit || cheeseLeft(s) === 0 || s.caught.length === s.pieces.length - 1;
  return out;
}

// The order of the round: the cat first if it caught every mouse. Else the free mice by cheese eaten, then the
// cat, then the caught mice by cheese eaten. Equal cheese shares a place.
export function order(s) {
  const byCheese = (free) => {
    const mice = s.pieces.flatMap((p, who) => (who !== s.cat && p.free === free ? [who] : []));
    return [...new Set(mice.map((who) => s.pieces[who].cheese))].sort((a, b) => b - a).map((c) => mice.filter((who) => s.pieces[who].cheese === c));
  };
  return [...byCheese(true), [s.cat], ...byCheese(false)];
}
