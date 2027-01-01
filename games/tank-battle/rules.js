// Tank Battle: tanks in a maze, shots that bounce once off a wall, one hit and you are out.
// One maze square is 1 by 1. No DOM and no timers, so Node can test it (test/games.test.js).
import { shuffle } from '../../kit/rules.js';
export { teamRound } from '../snake-arena/rules.js'; // in teams a round ends as it does for the snakes: when one team is left

export const TANK = 0.2, SHOT = 0.05; // radii
export const WALL = 0.1; // how thick a wall is
export const MAG = 4; // shots in a full gun
const RELOAD = 1.5; // seconds without a shot that fill the gun again
const TANK_SPEED = 2.1, SHOT_SPEED = 4, SHOT_LIFE = 5, MAX_BOUNCES = 1; // a shot is gone at the second wall it meets
const FIRE_WAIT = 0.3; // seconds between two shots
const REST = 0.05; // a stick under this is at rest; the phone's stick has its own rest zone, so this one is small
const SAFE = 0.2; // a new shot cannot hit the tank that fired it for this long: it starts inside it

// A maze where every square can be reached, with extra gaps so there is always more than one way round.
// right[r][c]: a wall between (c, r) and (c + 1, r). down[r][c]: a wall between (c, r) and (c, r + 1).
export function newMaze(cols, rows, rnd = Math.random) {
  const right = Array.from({ length: rows }, () => Array(cols - 1).fill(true));
  const down = Array.from({ length: rows - 1 }, () => Array(cols).fill(true));
  const seen = new Set(['0,0']), stack = [[0, 0]];
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const next = shuffle([[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]], rnd)
      .find(([nc, nr]) => nc >= 0 && nr >= 0 && nc < cols && nr < rows && !seen.has(`${nc},${nr}`));
    if (!next) { stack.pop(); continue; }
    const [nc, nr] = next;
    if (nr === r) right[r][Math.min(c, nc)] = false; else down[Math.min(r, nr)][c] = false;
    seen.add(`${nc},${nr}`);
    stack.push(next);
  }
  for (const row of [...right, ...down]) for (let k = 0; k < row.length; k++) if (row[k] && rnd() < 0.5) row[k] = false;
  const t = WALL / 2, rects = [[-t, -t, cols + t, t], [-t, rows - t, cols + t, rows + t], [-t, -t, t, rows + t], [cols - t, -t, cols + t, rows + t]];
  right.forEach((row, r) => row.forEach((on, c) => { if (on) rects.push([c + 1 - t, r - t, c + 1 + t, r + 1 + t]); }));
  down.forEach((row, r) => row.forEach((on, c) => { if (on) rects.push([c - t, r + 1 - t, c + 1 + t, r + 1 + t]); }));
  return { cols, rows, right, down, rects }; // rects: every wall as [x0, y0, x1, y1]
}

// Does a disc at (x, y) with radius r touch a wall?
export function touches(maze, x, y, r) {
  return maze.rects.some(([x0, y0, x1, y1]) => Math.hypot(x - Math.max(x0, Math.min(x, x1)), y - Math.max(y0, Math.min(y, y1))) < r);
}

// Tanks start far from each other: every next tank takes the square furthest from the tanks already placed.
// sides (teams only): 0 or 1 for each tank.
// friendly: friendly fire. Off, a shot passes through the tank that fired it, and in teams through its team-mates'
// tanks too. On, a shot can hit any tank: its own once it has left it, and in teams a team-mate's.
export function newRound(players, cols, rows, rnd = Math.random, sides = null, friendly = false) {
  const maze = newMaze(cols, rows, rnd);
  const cells = shuffle(Array.from({ length: cols * rows }, (_, k) => [k % cols, Math.floor(k / cols)]), rnd), picked = [cells[0]];
  while (picked.length < players) {
    const gap = (cell) => Math.min(...picked.map(([c, r]) => Math.hypot(c - cell[0], r - cell[1])));
    picked.push(cells.reduce((best, cell) => (gap(cell) > gap(best) ? cell : best)));
  }
  return {
    maze, sides, friendly, t: 0, shots: [],
    tanks: picked.map(([c, r]) => ({ x: c + 0.5, y: r + 0.5, a: Math.atan2(rows / 2 - r - 0.5, cols / 2 - c - 0.5), sx: 0, sy: 0, alive: true, firedAt: -9, ammo: MAG })),
  };
}

// The stick of a tank: x and y from -1 to 1.
export function drive(s, who, x, y) {
  const tank = s.tanks[who];
  if (!tank || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  const len = Math.hypot(x, y);
  tank.sx = len > 1 ? x / len : x;
  tank.sy = len > 1 ? y / len : y;
  return true;
}

// A tank fires the way it points. False when it cannot: out, too soon, or the gun is empty.
export function fire(s, who) {
  const tank = s.tanks[who];
  if (!tank || !tank.alive || s.t - tank.firedAt < FIRE_WAIT || !tank.ammo) return false;
  tank.firedAt = s.t;
  tank.ammo--;
  s.shots.push({ x: tank.x, y: tank.y, vx: Math.cos(tank.a) * SHOT_SPEED, vy: Math.sin(tank.a) * SHOT_SPEED, owner: who, age: 0, bounces: 0 });
  return true;
}

// One step. Returns { died: [who, ...], bounced: a shot met a wall, loaded: [who, ...] whose gun is full again }.
export function step(s, dt) {
  s.t += dt;
  const out = { died: [], bounced: false, loaded: [] };
  s.tanks.forEach((tank, who) => {
    if (tank.ammo < MAG && s.t - tank.firedAt >= RELOAD) { tank.ammo = MAG; out.loaded.push(who); }
  });
  for (const tank of s.tanks) {
    const len = Math.hypot(tank.sx, tank.sy);
    if (!tank.alive || len < REST) continue;
    tank.a = Math.atan2(tank.sy, tank.sx);
    const nx = tank.x + tank.sx * TANK_SPEED * dt, ny = tank.y + tank.sy * TANK_SPEED * dt; // one axis at a time, so a tank slides along a wall
    if (!touches(s.maze, nx, tank.y, TANK)) tank.x = nx;
    if (!touches(s.maze, tank.x, ny, TANK)) tank.y = ny;
  }
  s.shots = s.shots.filter((shot) => {
    shot.age += dt;
    const nx = shot.x + shot.vx * dt, ny = shot.y + shot.vy * dt;
    let met = false; // into a corner both ways turn in one step: that is one bounce, not two
    if (touches(s.maze, nx, shot.y, SHOT)) { shot.vx = -shot.vx; met = true; } else shot.x = nx;
    if (touches(s.maze, shot.x, ny, SHOT)) { shot.vy = -shot.vy; met = true; } else shot.y = ny;
    if (met) { shot.bounces++; out.bounced = true; }
    if (shot.age > SHOT_LIFE || shot.bounces > MAX_BOUNCES) return false;
    const spared = (who) => (s.friendly ? who === shot.owner && shot.age < SAFE : s.sides ? s.sides[who] === s.sides[shot.owner] : who === shot.owner);
    const hit = s.tanks.findIndex((tank, who) => tank.alive && !spared(who) && Math.hypot(tank.x - shot.x, tank.y - shot.y) < TANK + SHOT);
    if (hit < 0) return true;
    s.tanks[hit].alive = false;
    out.died.push(hit);
    return false;
  });
  return out;
}
