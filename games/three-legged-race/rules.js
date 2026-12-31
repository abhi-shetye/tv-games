// Three-Legged Race: the players run in pairs, 0 with 1, 2 with 3, and so on. A pair shares one runner: the first
// of the two is its left leg and the second its right leg. A step counts only in turn: left, right, left.
// Two players who both hammer the button do not get far: a runner cannot take more than about seven steps a second.
// No DOM and no timers, so Node can test it (test/v9-e.test.js).

export const TRACK = 72, SHORT_TRACK = 12; // steps from the start to the line: a race, a quick one
export const STUMBLE = 0.5; // seconds a pair stands after a step out of turn
export const STRIDE = 0.15; // seconds a step takes. One step may come this much early; a step that comes sooner still is a stumble
export const MIN_GAP = 0.055; // seconds: taps of one player closer together than this are not human; they are dropped
export const SOLO_GAP = 0.3; // seconds between the steps of a player whose partner is away, and who steps for both legs
const DRAG = 1.4; // a pair loses this share of its speed every second
export const LATE = 4, SHORT_LATE = 2; // seconds the others get after the first pair is home
export const LIMIT = 40, SHORT_LIMIT = 8; // seconds: a race never lasts longer

export const pairOf = (who) => who >> 1;
export const legOf = (who) => who & 1; // 0 the left leg, 1 the right leg

export function newRound(players, quick = false) {
  return {
    t: 0, track: quick ? SHORT_TRACK : TRACK, late: quick ? SHORT_LATE : LATE, limit: quick ? SHORT_LIMIT : LIMIT, first: 0, over: false,
    at: Array(players).fill(-9), // when each player last tapped
    // x: steps from the start; turn: the leg that steps next; free: when the step before it is done;
    // down: the pair stumbles until then; home: when it got home, or 0
    pairs: Array.from({ length: Math.ceil(players / 2) }, () => ({ x: 0, v: 0, turn: 0, free: 0, down: 0, home: 0, steps: 0 })),
  };
}

// A tap on Step. Returns 'step', 'stumble' (out of turn, or faster than legs can go: the pair stands for half a
// second), 'down' (the pair is still stumbling), 'soon' (too close to this player's last tap) or false (not a
// runner, or home, or the race is over). away(who): not at their phone; the partner of such a player, or of
// nobody, steps for both legs.
export function tap(s, who, away = () => false) {
  if (!Number.isInteger(who) || s.at[who] === undefined || s.over) return false;
  const pair = s.pairs[who >> 1], mate = who ^ 1, alone = s.at[mate] === undefined || away(mate);
  if (pair.home) return false;
  if (s.t - s.at[who] < (alone ? SOLO_GAP : MIN_GAP)) return 'soon';
  s.at[who] = s.t;
  if (s.t < pair.down) return 'down';
  if (!alone && (legOf(who) !== pair.turn || s.t < pair.free - STRIDE)) { pair.down = pair.free = s.t + STUMBLE; pair.v = 0; return 'stumble'; }
  pair.turn ^= 1;
  pair.free = Math.max(s.t, pair.free) + STRIDE;
  pair.v += DRAG; // a push of DRAG carries the pair 1 step before it has faded
  pair.steps++;
  return 'step';
}

// One step. Returns { home: the pairs that got home just now, over: the race is over }.
export function step(s, dt) {
  const home = [];
  if (s.over) return { home, over: true };
  s.t += dt;
  s.pairs.forEach((p, k) => {
    p.v -= p.v * DRAG * dt;
    if (p.home) return;
    p.x += p.v * dt;
    if (p.x < s.track) return;
    p.x = s.track;
    p.home = s.t;
    s.first ||= s.t;
    home.push(k);
  });
  s.over = s.pairs.every((p) => p.home) || (s.first > 0 && s.t - s.first > s.late) || s.t >= s.limit;
  return { home, over: s.over };
}

// The order of the race as groups of players: the pairs that are home by their time, then the others by how far
// they got. Both players of a pair share its place, and pairs that are level share one.
export function order(s) {
  const key = (p) => (p.home ? p.home : 1000 - p.x), out = [];
  const pairs = s.pairs.map((p, k) => [key(p), s.at.flatMap((_, who) => (who >> 1 === k ? [who] : []))]).sort((a, b) => a[0] - b[0]);
  pairs.forEach(([n, both], i) => { if (i && n === pairs[i - 1][0]) out[out.length - 1].push(...both); else out.push(both); });
  return out;
}
