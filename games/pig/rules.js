// Pig: roll one die as often as you dare. A 2 to 6 adds to the turn total, a 1 loses it. Bank to keep it.
// Pure rules: no DOM and no timers, so Node can test them (test/more-dice.test.js).

export const GOAL = 50;

// scores[i] is what player i has banked. total is what the player on turn has rolled and not yet banked.
export const newGame = (n, goal = GOAL) => ({ scores: Array(n).fill(0), turn: 0, total: 0, goal, winner: null });

function next(s) {
  s.total = 0;
  s.turn = (s.turn + 1) % s.scores.length;
}

// Player `who` rolls the die. Only the player on turn may. Returns { face, bust, lost, won }, or null.
// A turn that reaches the goal is banked and wins at once: there is nothing left to dare.
export function roll(s, who, rnd = Math.random) {
  if (s.winner != null || who !== s.turn) return null;
  const face = 1 + Math.floor(rnd() * 6);
  if (face === 1) {
    const lost = s.total;
    next(s);
    return { face, bust: true, lost, won: false };
  }
  s.total += face;
  if (s.scores[who] + s.total < s.goal) return { face, bust: false, lost: 0, won: false };
  s.scores[who] += s.total;
  s.total = 0;
  s.winner = who;
  return { face, bust: false, lost: 0, won: true };
}

// Player `who` banks the turn total, and the turn ends. With nothing to bank it is refused. Returns { banked }, or null.
export function bank(s, who) {
  if (s.winner != null || who !== s.turn || s.total < 1) return null;
  const banked = s.total;
  s.scores[who] += banked;
  next(s);
  return { banked };
}

// The host skips the player on turn: the turn ends and nothing is banked.
export function pass(s) {
  if (s.winner == null) next(s);
}
