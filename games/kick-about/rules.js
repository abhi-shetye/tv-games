// Kick About: football from above for two teams. The pitch is 16 by 9 with a goal in the middle of each end.
// The Cream team (side 0) has the left end and attacks to the right; the Red team (side 1) has the right end.
// No DOM and no timers, so Node can test it (test/v9-a.test.js). Big Ball and Try Line are played on the same
// pitch and use the players of this file (lineUp, kickOff, move, dash, jostle).
import { body, walk, keepIn, apart, gap } from '../../kit/field.js';
import { membersOf, edgeOf, teamOrder } from '../../kit/teams.js';

export const W = 16, H = 9; // units: the pitch
export const MOUTH = 2.6; // units: how high a goal mouth is
export const BALL = 0.24; // units: the ball's radius
export const TIME = 150, EXTRA = 45, PAUSE = 2; // seconds: a match, the golden goal after a level match, the rest after a goal
export const SPEED = 4.5; // units a second: a player at full tilt
export const DASH = 2.4, DASH_TIME = 0.22, DASH_WAIT = 2; // a dash: times the walking speed, seconds it lasts, seconds before the next one
const KICK = 10; // units a second: the ball after a kick
const REACH = 0.3; // units: a player with the ball this near kicks it
const SAFE = 0.25; // seconds: a kicked ball passes through its kicker for this long (it may lie behind them)
const DRAG = 1, STOP = 0.15; // the share of its speed the ball loses in a second; units a second under which it lies still
const BOUNCE = 0.7, TOUCH = 0.1; // the share of its speed the ball keeps off a wall, and off a player
const HARD = 2; // units a second into a wall that count as a bounce to be heard; a ball pushed along a wall is silent

// A player's radius in units, with the team's band: bigger when few play.
export const sizeOf = (n) => (n <= 4 ? 0.5 : n <= 8 ? 0.44 : 0.4);

// The players at a kick-off: each team in a row down its own half, x units from its own end, facing the middle.
// A team of seven or more stands in two rows. The smaller team is a little quicker (edge).
export function lineUp(sides, x = W * 0.3) {
  const r = sizeOf(sides.length);
  return sides.map((side, who) => {
    const mates = membersOf(sides, side), i = mates.indexOf(who), rows = mates.length > 6 ? 2 : 1;
    const px = x - (i % rows) * r * 3, py = (H * (Math.floor(i / rows) + 1)) / (Math.ceil(mates.length / rows) + 1);
    return body(side ? W - px : px, py, r, { side, a: side ? Math.PI : 0, dash: 0, wait: 0, edge: edgeOf(sides, side) });
  });
}

// Everyone back to their place. A stick that is held stays held: the phone sends it only when it moves.
export function kickOff(players, x) {
  lineUp(players.map((p) => p.side), x).forEach((fresh, who) => Object.assign(players[who], fresh, { sx: players[who].sx, sy: players[who].sy }));
}

// One step of a player: a dash runs straight the way they face; otherwise the stick turns and moves them.
export function move(p, dt, speed = SPEED) {
  p.wait = Math.max(0, p.wait - dt);
  if (p.dash > 0) {
    p.dash -= dt;
    p.vx = Math.cos(p.a) * speed * p.edge * DASH;
    p.vy = Math.sin(p.a) * speed * p.edge * DASH;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return;
  }
  if (Math.hypot(p.sx, p.sy) > 0.15) p.a = Math.atan2(p.sy, p.sx);
  walk(p, dt, speed * p.edge);
}

// A dash the way the player faces. False while the last one still has its wait.
export function dash(p) {
  if (!p || p.wait > 0) return false;
  p.dash = DASH_TIME;
  p.wait = DASH_WAIT;
  return true;
}

// Players do not pass through each other, and they stay on the pitch. The pairs are gone through forward and
// then backward, so that in a crowd no seat is better off than another.
export function jostle(players) {
  const n = players.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) apart(players[i], players[j]);
  for (let i = n - 1; i > 0; i--) for (let j = i - 1; j >= 0; j--) apart(players[i], players[j]);
  for (const p of players) keepIn(p, 0, 0, W, H);
}

const centre = () => ({ x: W / 2, y: H / 2, r: BALL, vx: 0, vy: 0, by: -1, safe: 0 }); // by: who touched the ball last

// sides: one 0 or 1 for each player. time and extra in seconds (extra 0: no golden goal).
export function newMatch(sides, time = TIME, extra = EXTRA) {
  return { sides, t: 0, time, extra, pause: 0, score: [0, 0], goals: sides.map(() => 0), players: lineUp(sides), ball: centre() };
}

// The match is over when the time is up and one team leads, or when the golden goal has run out too.
export const over = (s) => s.t >= s.time + s.extra || (s.t >= s.time && s.score[0] !== s.score[1]);

// The button: a kick the way the player faces when the ball is within reach, else a dash.
// Returns 'kick', 'dash' or false (nobody there, a pause, the match is over, or the dash is not ready).
export function press(s, who) {
  const p = s.players[who], b = s.ball;
  if (!p || s.pause > 0 || over(s)) return false;
  if (gap(p, b) >= REACH) return dash(p) && 'dash';
  Object.assign(b, { vx: Math.cos(p.a) * KICK, vy: Math.sin(p.a) * KICK, by: who, safe: SAFE });
  return 'kick';
}

// One step. Returns { goal: the side that scored or -1, scorer: who or -1 for an own goal, wall: the ball met a
// wall, done: the match is over }. The match clock also runs in the rest after a goal.
export function step(s, dt) {
  const out = { goal: -1, scorer: -1, wall: false, done: false }, b = s.ball;
  s.t += dt;
  if (s.pause > 0) s.pause -= dt;
  else {
    for (const p of s.players) move(p, dt);
    jostle(s.players);
    b.safe -= dt;
    const slow = Math.max(0, 1 - DRAG * dt);
    b.vx *= slow; b.vy *= slow;
    if (Math.hypot(b.vx, b.vy) < STOP) b.vx = b.vy = 0;
    b.x += b.vx * dt; b.y += b.vy * dt;
    let mx = 0, my = 0; // the ball is moved out of every player it is in, all at once: two who meet at the ball hold it between them or squeeze it out sideways, whoever sits first
    s.players.forEach((p, who) => { // a player who runs into the ball pushes it along: the dribble
      const deep = -gap(p, b);
      if (deep <= 0 || (b.by === who && b.safe > 0)) return;
      const d = Math.hypot(b.x - p.x, b.y - p.y), nx = d ? (b.x - p.x) / d : 1, ny = d ? (b.y - p.y) / d : 0;
      mx += nx * deep; my += ny * deep;
      const closing = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
      if (closing < 0) { b.vx -= (1 + TOUCH) * closing * nx; b.vy -= (1 + TOUCH) * closing * ny; }
      b.by = who;
    });
    b.x += mx; b.y += my;
    const inMouth = Math.abs(b.y - H / 2) < MOUTH / 2;
    if (inMouth && (b.x < 0 || b.x > W)) { // the middle of the ball is over the goal line
      const side = b.x < 0 ? 1 : 0, mine = b.by >= 0 && s.sides[b.by] === side;
      s.score[side]++;
      if (mine) s.goals[b.by]++;
      Object.assign(out, { goal: side, scorer: mine ? b.by : -1 });
      s.ball = centre();
      kickOff(s.players);
      s.pause = PAUSE;
    } else {
      if (b.y < BALL) { out.wall ||= b.vy < -HARD; b.y = BALL; b.vy = Math.abs(b.vy) * BOUNCE; }
      if (b.y > H - BALL) { out.wall ||= b.vy > HARD; b.y = H - BALL; b.vy = -Math.abs(b.vy) * BOUNCE; }
      if (!inMouth && b.x < BALL) { out.wall ||= b.vx < -HARD; b.x = BALL; b.vx = Math.abs(b.vx) * BOUNCE; }
      if (!inMouth && b.x > W - BALL) { out.wall ||= b.vx > HARD; b.x = W - BALL; b.vx = -Math.abs(b.vx) * BOUNCE; }
    }
  }
  out.done = over(s);
  return out;
}

// The order of the match as groups of players: the team with more goals, then the other; level is one group.
export const order = (s) => teamOrder(s.sides.map((_, who) => who), s.sides, s.score);
