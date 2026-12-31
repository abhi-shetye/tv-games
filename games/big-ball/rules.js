// Big Ball: two teams and one huge, heavy ball on a floor of 16 by 9. The ball moves by the sum of the pushes of
// the players who touch it: one alone moves it at a crawl, a team together moves it well. The Cream team (side 0)
// pushes it to the right, wholly over the Red team's end line; the Red team (side 1) pushes it to the left.
// No DOM and no timers, so Node can test it (test/v9-a.test.js). The players are those of Kick About.
import { keepIn, apart, touching } from '../../kit/field.js';
import { teamOrder } from '../../kit/teams.js';
import { W, H, lineUp, kickOff, move, jostle } from '../kick-about/rules.js';

export { W, H };
export const BALL = 1.1; // units: the ball's radius
export const LINE = 2.6; // units: each team's end line is this far in from its end of the floor
export const TIME = 150, TARGET = 2, PAUSE = 1.5; // seconds: a match; points that win it; seconds of rest after a point
const TOP = 3.6; // units a second: the ball with a crowd behind it (a player walks at 4.5)
const HALF = 2; // the push, counted in players, that moves the ball at half its top speed; one player gives a fifth
const HEAVY = 3; // how fast the ball takes up a new speed: its weight
const REACH = 0.06; // units: a player this near the ball pushes it
export const MID = 0.25; // units: a ball this near the middle of the floor is in nobody's half

// The ball in the middle and everyone in their places. In this game the smaller team is stronger (weight), not quicker.
function place(s) {
  s.ball = { x: W / 2, y: H / 2, r: BALL, vx: 0, vy: 0 };
  kickOff(s.players);
  for (const p of s.players) p.edge = 1;
}

// What k players of radius r push for, in players, when they stand side by side against the ball and all push
// at its middle: those at the sides push partly across it, so about four players' worth is the most that fits.
export function crowd(k, r) {
  let f = 0;
  for (let i = 0; i < k; i++) f += Math.max(0, Math.cos(((i - (k - 1) / 2) * 2 * r) / (BALL + r)));
  return k > 1 ? Math.max(f, crowd(k - 1, r)) : f;
}

// sides: one 0 or 1 for each player. time in seconds; target: the points that win the match.
// weight: what one player's push counts for. The players of the smaller team each push harder, so that the team
// side by side at the ball is a match for the bigger team side by side.
export function newMatch(sides, time = TIME, target = TARGET) {
  const size = [0, 1].map((side) => sides.filter((x) => x === side).length), players = lineUp(sides), r = players[0].r;
  const s = { sides, t: 0, time, target, pause: 0, score: [0, 0], pushed: sides.map(() => 0), weight: size.map((n) => crowd(Math.max(...size), r) / crowd(n, r)), players };
  place(s);
  return s;
}

// The match is over when a team has the points it needs, or when the time is up.
export const over = (s) => s.t >= s.time || s.score.some((n) => n >= s.target);

// One step. Returns { point: the side that scored or -1, done: the match is over }. The stick of a player is set
// with steer() of kit/field.js; s.pushed counts the seconds each player has pushed the ball.
export function step(s, dt) {
  const out = { point: -1, done: false }, b = s.ball;
  s.t += dt;
  if (s.pause > 0) s.pause -= dt;
  else {
    for (const p of s.players) move(p, dt);
    jostle(s.players);
    let fx = 0, fy = 0; // the sum of the pushes: each player pushes straight at the middle of the ball, as hard as their stick points that way
    s.players.forEach((p, who) => {
      if (!touching(p, b, REACH)) return;
      const d = Math.hypot(b.x - p.x, b.y - p.y) || 1, nx = (b.x - p.x) / d, ny = (b.y - p.y) / d;
      const push = Math.max(0, p.sx * nx + p.sy * ny) * s.weight[p.side];
      fx += nx * push; fy += ny * push;
      if (push > 0) s.pushed[who] += dt;
    });
    const f = Math.hypot(fx, fy), gain = (TOP * f) / (f * f + HALF * HALF), k = Math.min(1, HEAVY * dt); // gain * f is the speed for this push
    b.vx += (fx * gain - b.vx) * k;
    b.vy += (fy * gain - b.vy) * k;
    b.x += b.vx * dt; b.y += b.vy * dt;
    keepIn(b, 0, 0, W, H);
    for (const p of s.players) { apart(p, b, 1); keepIn(p, 0, 0, W, H); } // the ball gives way to nobody: whoever is in its way is moved
    const side = b.x - BALL > W - LINE ? 0 : b.x + BALL < LINE ? 1 : -1; // wholly over an end line
    if (side >= 0) {
      s.score[side]++;
      out.point = side;
      if (!over(s)) { place(s); s.pause = PAUSE; }
    }
  }
  out.done = over(s);
  return out;
}

// The order of the match as groups of players: the team with more points first. Level on points, the team that
// has the ball further from its own end is first; with the ball in the middle both teams share.
export function order(s) {
  const lead = Math.abs(s.ball.x - W / 2) < MID ? 0 : Math.sign(s.ball.x - W / 2);
  return teamOrder(s.sides.map((_, who) => who), s.sides, s.score[0] === s.score[1] ? [lead, -lead] : s.score);
}
