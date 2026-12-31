// Gully Cricket: the TV bowls and everyone bats the same ball at once, with one swing a ball. How close the
// swing is to the moment the ball reaches the bat decides the runs. No DOM and no timers, so Node can test it
// (test/v9-h.test.js).
import { rankBy } from '../../kit/rules.js';

export const BALLS = 12; // balls in a match
export const WICKETS = 3; // wickets a batter has
export const FLIGHT = [0.9, 1.6]; // seconds a ball takes from the bowler's hand to the bat: the least and the most
export const ON_STUMPS = 0.5; // the chance that a ball is on the stumps
export const SLOW = 0.3; // the chance that a ball is slower than it looks
export const PITCH = 0.6; // the share of the way at which every ball bounces
export const LOOK = 0.7; // a slower ball reaches its bounce in this share of the time a plain ball would take
export const HITS = [[0.06, 6], [0.11, 4], [0.17, 2], [0.24, 1]]; // a swing within so many seconds of the right moment: so many runs
export const EDGE = 0.4; // seconds: a swing that scores nothing but is within this is an edge, and caught
export const LAG = 0.04; // seconds a tap is taken to have been on its way from the phone
export const RUN_UP = 2; // seconds from the bowler's mark to the ball leaving the hand
export const SHOW = 2.6; // seconds the result of a ball stays up

// stage: 'run' (the bowler runs up; the ball is known already), 'fly' (the ball is on its way, and for a moment
// after it has passed the bat), 'show' (what everyone made of it) or 'done'. n: the number of this ball.
// tau: seconds since the ball left the hand. ball: { T: seconds to the bat, slow, stumps }.
// A batter's last: null (nothing yet this ball), the runs of a hit (6, 4, 2 or 1), 'caught', 'bowled', 'miss' or 'left'.
export function newMatch(players, balls = BALLS, runUp = RUN_UP, show = SHOW, rnd = Math.random) {
  const s = {
    t: 0, balls, runUp, show, n: 0, stage: 'show', left: 0, tau: 0, ball: null,
    bats: Array.from({ length: players }, () => ({ runs: 0, wkts: 0, sixes: 0, in: true, last: null })),
  };
  next(s, rnd);
  return s;
}

function next(s, rnd) {
  s.n++;
  s.ball = { T: FLIGHT[0] + rnd() * (FLIGHT[1] - FLIGHT[0]), slow: rnd() < SLOW, stumps: rnd() < ON_STUMPS };
  s.stage = 'run';
  s.left = s.runUp;
  s.tau = 0;
  for (const b of s.bats) b.last = null;
}

function lose(b) {
  b.wkts++;
  if (b.wkts >= WICKETS) b.in = false;
}

// How far a ball is on its way, tau seconds after it left the hand: 0 at the hand, 1 at the bat, more behind it.
// A slower ball sets off like a quicker one and loses its speed where it bounces.
export function where(ball, tau) {
  if (!ball.slow) return tau / ball.T;
  const bounce = PITCH * ball.T * LOOK;
  return tau < bounce ? (PITCH * tau) / bounce : PITCH + ((1 - PITCH) * (tau - bounce)) / (ball.T - bounce);
}

// A phone's tap. Returns what the swing made (the runs, 'caught' or 'miss'), or null when it does not count:
// no such batter, innings over, no ball on its way, or a second swing at the same ball.
export function swing(s, who) {
  const b = s.bats[who];
  if (!b || !b.in || s.stage !== 'fly' || b.last !== null) return null;
  const off = Math.abs(s.tau - LAG - s.ball.T);
  const hit = HITS.find(([within]) => off <= within);
  if (hit) {
    b.runs += hit[1];
    if (hit[1] === 6) b.sixes++;
    b.last = hit[1];
  } else if (off <= EDGE) {
    b.last = 'caught';
    lose(b);
  } else b.last = 'miss';
  return b.last;
}

// One step. Returns { bowled, judged, next }: the ball left the hand, the ball is over (everyone has a result),
// or the next ball's run-up began, in this step.
export function step(s, dt, rnd = Math.random) {
  const e = { bowled: false, judged: false, next: false };
  if (s.stage === 'done') return e;
  s.t += dt;
  if (s.stage === 'fly') s.tau += dt;
  s.left -= dt;
  if (s.left > 0) return e;
  if (s.stage === 'run') {
    s.stage = 'fly';
    s.left = s.ball.T + EDGE + LAG; // until a late swing could no longer count
    s.tau = 0;
    e.bowled = true;
  } else if (s.stage === 'fly') {
    for (const b of s.bats) { // whoever did not put bat to ball: bowled by a ball on the stumps, a swing and a miss too
      if (!b.in || (b.last !== null && b.last !== 'miss')) continue;
      if (s.ball.stumps) { b.last = 'bowled'; lose(b); } else b.last ??= 'left';
    }
    s.stage = 'show';
    s.left = s.show;
    e.judged = true;
  } else if (s.n >= s.balls || !s.bats.some((b) => b.in)) s.stage = 'done';
  else { next(s, rnd); e.next = true; }
  return e;
}

export const over = (s) => s.stage === 'done';

// The order of the match as groups of players, best first: most runs, then fewer wickets lost.
export const order = (s) => rankBy(s.bats.map((b, who) => [who, b.runs * 10 - b.wkts]));
