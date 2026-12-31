// Tug of War: two teams, one rope, and a flag in the middle of it. The flag starts at 0; the Cream team (side 0)
// pulls left and wins at -line, the Red team (side 1) pulls right and wins at +line. No DOM and no timers, so
// Node can test it (test/more-action.test.js).

export const KICK = 1; // pull that a good tap adds
export const DRAG = 1.4; // how fast a pull fades without taps: six taps a second hold a pull of about 4
export const SLIP = 0.5; // the same hand twice: the hands slip, and the player keeps this share of the pull
export const MIN_GAP_MS = 55; // taps closer together than this are not human; they add nothing
const GAIN = 0.08; // the flag's speed for a difference of 1 between the two teams' pulls
const HEAVY = 4; // how fast the rope takes up a new speed: its weight, so the flag does not twitch

// sides: 0 or 1 for each player (ctx.sides). The teams may be uneven.
export function newRound(sides, line = 1) {
  return { t: 0, x: 0, v: 0, line, sides, hands: sides.map(() => ({ pull: 0, last: -1, at: -Infinity })) };
}

// A tap of one hand (0 left, 1 right) at `now` milliseconds. Returns 'pull', 'slip', 'soon' (too close to the
// tap before it) or false (not a tap at all).
export function tap(s, who, hand, now) {
  const p = s.hands[who];
  if (!p || (hand !== 0 && hand !== 1) || !Number.isFinite(now)) return false;
  const same = hand === p.last;
  p.last = hand; // also for a tap that came too soon: two messages that arrive in a bunch must not make the next tap a slip
  if (now - p.at < MIN_GAP_MS) return 'soon';
  p.at = now;
  if (same) { p.pull *= SLIP; return 'slip'; }
  p.pull += KICK;
  return 'pull';
}

// How hard a side pulls: the average of its players, so a side with one player more is no stronger. A player
// who is away does not count, and a side with nobody there pulls 0. away(who) says who is away.
export function teamPull(s, side, away = () => false) {
  let sum = 0, n = 0;
  s.hands.forEach((p, who) => { if (s.sides[who] === side && !away(who)) { sum += p.pull; n++; } });
  return n ? sum / n : 0;
}

// One step. Returns the side that has pulled the flag over its line (0 or 1), or -1.
export function step(s, dt, away) {
  s.t += dt;
  for (const p of s.hands) p.pull -= p.pull * DRAG * dt;
  const want = (teamPull(s, 1, away) - teamPull(s, 0, away)) * GAIN;
  s.v += (want - s.v) * Math.min(1, HEAVY * dt);
  s.x += s.v * dt;
  if (Math.abs(s.x) < s.line) return -1;
  s.x = Math.sign(s.x) * s.line;
  return s.x < 0 ? 0 : 1;
}

// The order of a round as groups of players: the side the flag is on, then the other side. With the flag dead
// centre both sides share.
export function order(s) {
  const all = s.hands.map((_, who) => who), on = s.x < 0 ? 0 : 1;
  return s.x === 0 ? [all] : [all.filter((who) => s.sides[who] === on), all.filter((who) => s.sides[who] !== on)];
}
