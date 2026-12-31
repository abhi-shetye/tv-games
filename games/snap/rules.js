// Snap: the rules. No DOM here, and the clock comes in from outside, so Node can test them.
// The TV turns cards onto one pile. When the top two cards have the same rank, the first player to snap takes the
// pile: a point a card. A snap at anything else costs a point and a short freeze. A pair that nobody snaps is
// covered by the next card, and the pile grows. The game is a set number of pairs.
import { deck, rankOf } from '../../kit/rules.js';

export const TUNE = { pairs: 10, turn: 1400, open: 2500, frozen: 3000, show: 2200 }; // times in ms
export const QUICK_TUNE = { pairs: 3, turn: 450, open: 1500, frozen: 800, show: 700 };

export function newGame(players, now, tune = TUNE, rnd = Math.random) {
  return {
    tune, rnd, pile: [], pair: false, done: 0, since: 0, next: now + 2 * tune.turn, over: false, last: null,
    score: new Map(players.map((id) => [id, 0])), snaps: new Map(), wrong: new Map(), frozen: new Map(),
  };
}

// The deck never runs out: every card is drawn fresh. A pair comes about one card in five, never in the first two
// cards after the last pair, and always by the eighth, so nobody waits long.
function draw(s) {
  const top = s.pile.at(-1);
  const pair = top != null && s.since >= 2 && (s.since >= 7 || s.rnd() < 0.22);
  const pool = deck().filter((c) => top == null || (c !== top && (rankOf(c) === rankOf(top)) === pair));
  return pool[Math.floor(s.rnd() * pool.length)];
}

// Time passes. Returns what happened: null, 'turn' (a card), 'pair' (a card that makes a pair) or 'over'.
export function tick(s, now) {
  if (s.over || now < s.next) return null;
  if (s.pair) Object.assign(s, { pair: false, done: s.done + 1, since: 0, last: { missed: rankOf(s.pile.at(-1)) } }); // nobody snapped it
  if (s.done >= s.tune.pairs) { s.over = true; return 'over'; }
  s.pile.push(draw(s));
  s.since++;
  s.pair = s.pile.length > 1 && rankOf(s.pile.at(-1)) === rankOf(s.pile.at(-2));
  s.next = now + (s.pair ? s.tune.open : s.tune.turn);
  return s.pair ? 'pair' : 'turn';
}

// A player snaps. Returns null (not counted: frozen, or no pile to snap at), 'snap' (they take the pile) or 'wrong'.
export function snap(s, who, now) {
  if (s.over || !s.score.has(who) || !s.pile.length || now < (s.frozen.get(who) ?? 0)) return null;
  if (!s.pair) {
    s.score.set(who, s.score.get(who) - 1);
    s.wrong.set(who, (s.wrong.get(who) ?? 0) + 1);
    s.frozen.set(who, now + s.tune.frozen);
    s.last = { who, wrong: true };
    return 'wrong';
  }
  s.last = { who, got: s.pile.length, cards: s.pile.slice(-2) };
  s.score.set(who, s.score.get(who) + s.pile.length);
  s.snaps.set(who, (s.snaps.get(who) ?? 0) + 1);
  Object.assign(s, { pile: [], pair: false, done: s.done + 1, since: 0, next: now + s.tune.show });
  return 'snap';
}
