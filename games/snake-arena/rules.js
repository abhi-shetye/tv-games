// Snake Arena and Light Trails share this engine: snakes on a grid that all move one square at each tick.
// A snake dies on a wall or on any body. In trails mode nothing ever leaves the board: every snake draws a
// line that stays. No DOM and no timers, so Node can test it (test/games.test.js).
import { teamOrder } from '../../kit/teams.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
const key = (x, y) => `${x},${y}`;

// n snakes of length 3 on a ring round the middle, each heading round the ring, so nobody starts face to face. opts: { trails, food: how many lie on the board }.
export function newRound(n, cols, rows, { trails = false, food = 0 } = {}, rnd = Math.random) {
  const turn = rnd() * Math.PI * 2;
  const s = { cols, rows, trails, food: [], ticks: 0, snakes: [] };
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
    const x = Math.round((cols - 1) / 2 + cx * cols * 0.36), y = Math.round((rows - 1) / 2 + cy * rows * 0.36);
    const dir = Math.abs(cy) * cols > Math.abs(cx) * rows ? (cy > 0 ? 3 : 1) : (cx > 0 ? 2 : 0);
    const [dx, dy] = DIRS[dir];
    s.snakes.push({ cells: [[x, y], [x - dx, y - dy], [x - 2 * dx, y - 2 * dy]], dir, turns: [], alive: true, grow: 0 });
  }
  for (let k = 0; k < food; k++) addFood(s, rnd);
  return s;
}

function addFood(s, rnd) {
  const taken = new Set(s.food.map(([x, y]) => key(x, y)));
  for (const snake of s.snakes) for (const [x, y] of snake.cells) taken.add(key(x, y));
  for (let tries = 0; tries < 60; tries++) { // ponytail: random tries; a board too full for 60 tries simply has one food less
    const x = Math.floor(rnd() * s.cols), y = Math.floor(rnd() * s.rows);
    if (!taken.has(key(x, y))) { s.food.push([x, y]); return; }
  }
}

// A player asks for a direction. A snake turns once a tick, so two quick turns (round a corner, or right back
// along the next row) wait in line and none is lost. A turn back on itself, or the way it already goes, is not a turn.
export function steer(s, who, d) {
  const snake = s.snakes[who];
  if (!snake || !snake.alive || !Number.isInteger(d) || d < 0 || d > 3) return false;
  const from = snake.turns.length ? snake.turns[snake.turns.length - 1] : snake.dir;
  if (d === from || (d + 2) % 4 === from) return false;
  if (snake.turns.length >= 2) snake.turns[1] = d; // the newest wish replaces the second in line
  else snake.turns.push(d);
  return true;
}

// Everyone moves one square. Returns { died: [who, ...], ate: [who, ...] }.
export function tick(s, rnd = Math.random) {
  s.ticks++;
  const alive = s.snakes.map((snake, who) => [snake, who]).filter(([snake]) => snake.alive);
  const next = new Map(), blocked = new Set();
  for (const [snake, who] of alive) {
    if (snake.turns.length) snake.dir = snake.turns.shift();
    const [x, y] = snake.cells[0], [dx, dy] = DIRS[snake.dir];
    next.set(who, [x + dx, y + dy]);
  }
  const onFood = (x, y) => s.food.findIndex(([fx, fy]) => fx === x && fy === y);
  for (const snake of s.snakes) { // a dead snake's line stays in trails mode; in snake mode its cells are already gone
    const moves = snake.alive && !s.trails && snake.grow === 0 && onFood(...next.get(s.snakes.indexOf(snake))) < 0;
    snake.cells.forEach(([x, y], k) => { if (!(moves && k === snake.cells.length - 1)) blocked.add(key(x, y)); }); // a tail that moves on leaves its square free
  }
  const heads = new Map();
  for (const [, who] of alive) { const k = key(...next.get(who)); heads.set(k, (heads.get(k) ?? 0) + 1); }
  const died = [], ate = [];
  for (const [, who] of alive) {
    const [x, y] = next.get(who);
    if (x < 0 || y < 0 || x >= s.cols || y >= s.rows || blocked.has(key(x, y)) || heads.get(key(x, y)) > 1) died.push(who);
  }
  for (const [snake, who] of alive) {
    if (died.includes(who)) { snake.alive = false; if (!s.trails) snake.cells = []; continue; }
    const [x, y] = next.get(who), f = onFood(x, y);
    snake.cells.unshift([x, y]);
    if (f >= 0) { s.food.splice(f, 1); snake.grow += 2; ate.push(who); }
    if (s.trails) continue;
    if (snake.grow > 0) snake.grow--;
    else snake.cells.pop();
  }
  for (let k = 0; k < ate.length; k++) addFood(s, rnd);
  return { died, ate };
}

// A round in teams. pieces: one { alive } for each player; sides: 0 or 1 for each of them; over: the time is up.
// null while both sides have someone alive. Then the order of the round, as groups of positions: the side with
// more left alive, then the other side; with as many left on both sides, everyone shares it.
export function teamRound(pieces, sides, over = false) {
  const left = [0, 1].map((side) => pieces.filter((p, who) => p.alive && sides[who] === side).length);
  return left[0] && left[1] && !over ? null : teamOrder(pieces.map((_, who) => who), sides, left);
}
