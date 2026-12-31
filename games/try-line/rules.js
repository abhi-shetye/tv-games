// Try Line: touch rugby for two teams on a pitch of 16 by 9 with a try zone at each end, and one ball. The Cream
// team (side 0) carries the ball to the right, into the zone at the Red end; the Red team (side 1) to the left.
// A defender who touches the carrier takes the ball. No DOM and no timers, so Node can test it
// (test/v9-a.test.js). The players are those of Kick About, with two things more: stand and safe.
import { gap, touching } from '../../kit/field.js';
import { membersOf, teamOrder } from '../../kit/teams.js';
import { W, H, SPEED, lineUp, kickOff, move, dash, jostle } from '../kick-about/rules.js';

export { W, H };
export const ZONE = 1.2; // units: how deep a try zone is
export const BALL = 0.26; // units: the ball's radius
export const TIME = 150, PAUSE = 1.5; // seconds: a match; the rest after a try
export const SAFE = 0.8, STAND = 1; // seconds: a new carrier cannot be tagged; a tagged player stands
const ROW = 3.2; // units: a team lines up this far from its own end
const CARRY = 0.85; // the carrier's share of the walking speed
const PASS = 12; // units a second: a passed ball
const OWN = 0.3; // seconds before a passer can take their own pass again
const DRAG = 1.2, STOP = 0.3; // the share of its speed a loose ball loses in a second; units a second under which it lies still
const BOUNCE = 0.6, HARD = 2; // the share of its speed the ball keeps off a wall; units a second into a wall that count as a bounce
const TAG = 0.08; // units: a defender this near the carrier has touched them
// How much quicker the smaller team is, times the share of all the players that it is short of: at 3 against 1
// the one walks at 1 + 0.27 * 2 / 4. Found with test bots: in a game of tag the edge of kit/teams.js is too much for big teams.
const EDGE = 0.27;

// Is this player in the zone they attack?
const inZone = (p) => (p.side ? p.x < ZONE : p.x > W - ZONE);

// The ball is in this player's hands. Taken inside the zone it is not live: a try needs the ball carried over the line.
function take(s, who) {
  const p = s.players[who];
  Object.assign(s.ball, { held: who, x: p.x, y: p.y, vx: 0, vy: 0, live: !inZone(p) });
}

// Everyone to their places, and a player of this side, each in turn, has the ball. away(who): that phone is gone,
// so the ball goes to a team-mate if there is one.
function serve(s, side, away = () => false) {
  kickOff(s.players, ROW);
  for (const p of s.players) { p.stand = p.safe = 0; p.edge = s.edge[p.side]; }
  const team = membersOf(s.sides, side), here = team.filter((who) => !away(who)), pool = here.length ? here : team;
  take(s, pool[s.turn[side]++ % pool.length]);
}

// sides: one 0 or 1 for each player. time in seconds. The team that starts with the ball is drawn by lot.
export function newMatch(sides, time = TIME, rnd = Math.random) {
  const s = {
    sides, t: 0, time, pause: 0, score: [0, 0], tries: sides.map(() => 0), tags: sides.map(() => 0), turn: [0, 0],
    edge: [0, 1].map((side) => 1 + (EDGE * Math.max(0, sides.length - 2 * membersOf(sides, side).length)) / sides.length), // each team's speed: 1 for the bigger one
    players: lineUp(sides, ROW).map((p) => ({ ...p, stand: 0, safe: 0 })),
    ball: { x: 0, y: 0, r: BALL, vx: 0, vy: 0, held: -1, from: -1, own: 0, live: true }, // held: who carries it, -1 when it is loose; from: who passed it
  };
  serve(s, rnd() < 0.5 ? 0 : 1);
  return s;
}

export const over = (s) => s.t >= s.time;

// The button. The carrier passes: the ball flies the way they face, which is the way their stick points.
// Anyone else dashes. Returns 'pass', 'dash' or false (nobody there, a rest, standing after a tag, the dash not ready).
export function press(s, who) {
  const p = s.players[who], b = s.ball;
  if (!p || s.pause > 0 || over(s) || p.stand > 0) return false;
  if (b.held !== who) return dash(p) && 'dash';
  Object.assign(b, { held: -1, from: who, own: OWN, x: p.x, y: p.y, vx: Math.cos(p.a) * PASS, vy: Math.sin(p.a) * PASS });
  return 'pass';
}

// One step. Returns { try: the side that scored or -1, by: who scored, tag: who took the ball by a touch or -1,
// from: whom they took it from, caught: who took a loose ball or -1, wall: the ball met a wall, done }.
// away(who) is used after a try, to give the ball to a player who is there.
export function step(s, dt, away) {
  const out = { try: -1, by: -1, tag: -1, from: -1, caught: -1, wall: false, done: false }, b = s.ball;
  s.t += dt;
  if (s.pause > 0) s.pause -= dt;
  else {
    s.players.forEach((p, who) => {
      p.safe = Math.max(0, p.safe - dt);
      if (p.stand > 0) { p.stand -= dt; p.vx = p.vy = p.dash = 0; } else move(p, dt, SPEED * (b.held === who ? CARRY : 1));
    });
    jostle(s.players);
    if (b.held < 0) { // a loose ball flies, slows and bounces; the nearest player it touches takes it
      b.own -= dt;
      const slow = Math.max(0, 1 - DRAG * dt);
      b.vx *= slow; b.vy *= slow;
      if (Math.hypot(b.vx, b.vy) < STOP) b.vx = b.vy = 0;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < BALL) { out.wall ||= b.vx < -HARD; b.x = BALL; b.vx = Math.abs(b.vx) * BOUNCE; }
      if (b.x > W - BALL) { out.wall ||= b.vx > HARD; b.x = W - BALL; b.vx = -Math.abs(b.vx) * BOUNCE; }
      if (b.y < BALL) { out.wall ||= b.vy < -HARD; b.y = BALL; b.vy = Math.abs(b.vy) * BOUNCE; }
      if (b.y > H - BALL) { out.wall ||= b.vy > HARD; b.y = H - BALL; b.vy = -Math.abs(b.vy) * BOUNCE; }
      s.players.forEach((p, who) => {
        if (p.stand > 0 || (who === b.from && b.own > 0) || !touching(p, b)) return;
        if (out.caught < 0 || gap(p, b) < gap(s.players[out.caught], b)) out.caught = who;
      });
      if (out.caught >= 0) {
        take(s, out.caught);
        if (s.sides[b.from] !== s.sides[out.caught]) s.players[out.caught].safe = SAFE; // the other team's pass: safe as after a tag, or the passer would touch it straight back
      }
    } else { // a defender who touches the carrier takes the ball; the carrier stands, and the new carrier is safe for a moment
      const c = s.players[b.held];
      const who = c.safe > 0 ? -1 : s.players.findIndex((p) => p.side !== c.side && p.stand <= 0 && touching(p, c, TAG));
      if (who >= 0) {
        Object.assign(out, { tag: who, from: b.held });
        c.stand = STAND;
        s.tags[who]++;
        take(s, who);
        s.players[who].safe = SAFE;
      }
    }
    if (b.held >= 0) {
      const c = s.players[b.held];
      b.x = c.x; b.y = c.y;
      if (!inZone(c)) b.live = true;
      else if (b.live) { // carried into the zone: a try, and the other team starts with the ball at its own end
        s.score[c.side]++;
        s.tries[b.held]++;
        Object.assign(out, { try: c.side, by: b.held });
        serve(s, 1 - c.side, away);
        s.pause = PAUSE;
      }
    }
  }
  out.done = over(s);
  return out;
}

// The order of the match as groups of players: the team with more tries, then the other; level is one group.
export const order = (s) => teamOrder(s.sides.map((_, who) => who), s.sides, s.score);
