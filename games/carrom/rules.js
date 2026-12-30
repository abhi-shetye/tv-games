// Carrom: flick the striker from the base line to knock coins into the four corner pockets.
// Point carrom: anyone may pocket any coin. Black 1, white 2, the queen 5, but the queen only counts once it is
// "covered" by another coin, in the same shot or your next one. Pocket the striker and you lose a point.
// The board is 1 by 1. No DOM and no timers, so Node can test it (test/games.test.js).

export const COIN = 0.027, STRIKER = 0.036, POCKET = 0.058; // radii
export const BASE_Y = 0.84, BASE = [0.2, 0.8]; // the base line: its height, and from where to where the striker may stand
export const POINTS = { b: 1, w: 2, q: 5 };
export const POCKETS = [[0.042, 0.042], [0.958, 0.042], [0.042, 0.958], [0.958, 0.958]];
const FRICTION = 0.9; // how fast a sliding piece slows (board widths a second, each second)
const MAX_SHOT = 2.8; // the striker's speed at full pull
const WALL_BOUNCE = 0.72, COIN_BOUNCE = 0.93, STRIKER_MASS = 1.5;
const MAX_ROLL = 12; // seconds: a shot is over by then whatever still creeps

const coin = (kind, x, y) => ({ kind, x, y, vx: 0, vy: 0, r: COIN, m: 1, in: false });

// The queen in the middle, six coins round it and twelve round those, white and black in turn.
export function newGame(players, turns = Math.ceil(40 / players)) {
  const coins = [coin('q', 0.5, 0.5)], d = COIN * 2.06;
  for (let k = 0; k < 6; k++) coins.push(coin(k % 2 ? 'b' : 'w', 0.5 + Math.cos(k * Math.PI / 3 + Math.PI / 2) * d, 0.5 + Math.sin(k * Math.PI / 3 + Math.PI / 2) * d));
  for (let k = 0; k < 12; k++) {
    const far = k % 2 ? d * Math.sqrt(3) : d * 2, a = k * Math.PI / 6 + Math.PI / 2;
    coins.push(coin(k % 2 ? 'w' : 'b', 0.5 + Math.cos(a) * far, 0.5 + Math.sin(a) * far));
  }
  return {
    coins, pts: Array(players).fill(0), left: Array(players).fill(turns), turn: 0, phase: 'aim', queenDue: null, shot: [], rolled: 0,
    striker: { kind: 's', x: 0.5, y: BASE_Y, vx: 0, vy: 0, r: STRIKER, m: STRIKER_MASS, in: false },
  };
}

export const onBoard = (s) => s.coins.filter((c) => !c.in);
// A coin lies where the striker stands: it must move along before it can shoot.
export const blocked = (s) => onBoard(s).some((c) => Math.hypot(c.x - s.striker.x, c.y - s.striker.y) < c.r + STRIKER);

// Put the striker on the base line: x from 0 (left end) to 1 (right end).
export function place(s, who, x) {
  if (s.phase !== 'aim' || who !== s.turn || !Number.isFinite(x)) return false;
  s.striker.x = BASE[0] + Math.min(1, Math.max(0, x)) * (BASE[1] - BASE[0]);
  return true;
}

// Shoot: (dx, dy) is the way the striker goes; its length, up to 1, is how hard.
export function shoot(s, who, dx, dy) {
  if (s.phase !== 'aim' || who !== s.turn || !Number.isFinite(dx) || !Number.isFinite(dy) || blocked(s)) return false;
  const len = Math.hypot(dx, dy), power = Math.min(1, len);
  if (len < 0.1) return false;
  Object.assign(s.striker, { vx: (dx / len) * power * MAX_SHOT, vy: (dy / len) * power * MAX_SHOT });
  s.phase = 'roll';
  s.shot = [];
  s.rolled = 0;
  return true;
}

function meet(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), min = a.r + b.r;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist, ny = dy / dist, overlap = min - dist, total = a.m + b.m;
  a.x -= nx * overlap * (b.m / total); a.y -= ny * overlap * (b.m / total);
  b.x += nx * overlap * (a.m / total); b.y += ny * overlap * (a.m / total);
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return false;
  const push = -(1 + COIN_BOUNCE) * closing / (1 / a.m + 1 / b.m);
  a.vx -= (push / a.m) * nx; a.vy -= (push / a.m) * ny;
  b.vx += (push / b.m) * nx; b.vy += (push / b.m) * ny;
  return true;
}

// A coin comes back: on the middle spot, or the nearest free place round it.
function putBack(s, c) {
  Object.assign(c, { in: false, vx: 0, vy: 0 });
  for (let ring = 0; ring < 12; ring++) {
    for (let k = 0; k < Math.max(1, ring * 6); k++) {
      const a = (k / Math.max(1, ring * 6)) * Math.PI * 2, x = 0.5 + Math.cos(a) * ring * COIN * 2.1, y = 0.5 + Math.sin(a) * ring * COIN * 2.1;
      if (!s.coins.some((o) => o !== c && !o.in && Math.hypot(o.x - x, o.y - y) < COIN * 2.02)) { c.x = x; c.y = y; return; }
    }
  }
}

function nextTurn(s) {
  s.left[s.turn]--;
  s.striker.x = 0.5;
  if (!onBoard(s).length || s.left.every((n) => n <= 0)) { s.phase = 'over'; return; }
  do s.turn = (s.turn + 1) % s.pts.length; while (s.left[s.turn] <= 0);
  s.phase = 'aim';
}

// Everything has stopped: count the shot. Returns what happened, for the screens to say.
function settle(s) {
  const who = s.turn, got = s.shot, coins = got.filter((c) => c.kind !== 'q'), queen = got.find((c) => c.kind === 'q');
  const out = { who, got: got.map((c) => c.kind), foul: s.striker.in, points: 0, queen: null, again: false }; // queen: 'covered', 'due' or 'back'
  const back = () => putBack(s, s.coins.find((c) => c.kind === 'q'));
  if (out.foul) {
    got.forEach((c) => putBack(s, c));
    if (s.queenDue === who) { back(); s.queenDue = null; out.queen = 'back'; }
    out.points = -Math.min(1, s.pts[who]);
  } else {
    out.points = coins.reduce((sum, c) => sum + POINTS[c.kind], 0);
    if (s.queenDue === who) {
      s.queenDue = null;
      if (coins.length) { out.points += POINTS.q; out.queen = 'covered'; } else { back(); out.queen = 'back'; }
    }
    if (queen) {
      if (coins.length || !onBoard(s).length) { out.points += POINTS.q; out.queen = 'covered'; } // the last piece on the board needs no cover
      else { s.queenDue = who; out.queen = 'due'; }
    }
    out.again = got.length > 0 && onBoard(s).length > 0;
  }
  s.pts[who] += out.points;
  Object.assign(s.striker, { in: false, vx: 0, vy: 0, y: BASE_Y });
  if (out.again) { s.phase = 'aim'; s.striker.x = 0.5; } else nextTurn(s);
  out.over = s.phase === 'over';
  return out;
}

// One step of a rolling shot. Returns { clack: pieces met, dropped: [kind, ...], done: the count of the shot, or null }.
export function step(s, dt) {
  const out = { clack: false, dropped: [], done: null };
  if (s.phase !== 'roll') return out;
  const live = [s.striker, ...s.coins].filter((p) => !p.in);
  for (let half = 0; half < 2; half++) { // two small steps, so a fast striker cannot jump over a coin
    const h = dt / 2;
    for (const p of live) {
      const speed = Math.hypot(p.vx, p.vy), slower = Math.max(0, speed - FRICTION * h);
      if (speed) { p.vx *= slower / speed; p.vy *= slower / speed; }
      p.x += p.vx * h; p.y += p.vy * h;
      if (p.x < p.r) { p.x = p.r; p.vx = Math.abs(p.vx) * WALL_BOUNCE; }
      if (p.x > 1 - p.r) { p.x = 1 - p.r; p.vx = -Math.abs(p.vx) * WALL_BOUNCE; }
      if (p.y < p.r) { p.y = p.r; p.vy = Math.abs(p.vy) * WALL_BOUNCE; }
      if (p.y > 1 - p.r) { p.y = 1 - p.r; p.vy = -Math.abs(p.vy) * WALL_BOUNCE; }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (!live[i].in && !live[j].in && meet(live[i], live[j])) out.clack = true;
    for (const p of live) {
      if (p.in || !POCKETS.some(([x, y]) => Math.hypot(p.x - x, p.y - y) < POCKET * 0.85)) continue;
      p.in = true; p.vx = p.vy = 0;
      out.dropped.push(p.kind);
      if (p !== s.striker) s.shot.push(p);
    }
  }
  s.rolled += dt;
  if (s.rolled > MAX_ROLL || live.every((p) => p.in || (p.vx === 0 && p.vy === 0))) out.done = settle(s);
  return out;
}

// The host skips a player who has wandered off.
export function pass(s) {
  if (s.phase !== 'aim') return false;
  if (s.queenDue === s.turn) { putBack(s, s.coins.find((c) => c.kind === 'q')); s.queenDue = null; }
  nextTurn(s);
  return true;
}
