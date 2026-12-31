// Hearts: take tricks, but not the hearts. Each heart is a point against you and the Queen of spades is 13.
// Three hands, and the fewest points wins. There is no trump.
// Pure rules: no DOM and no timers, so Node can test them (test/card-games.test.js).
import { suitOf } from '../../kit/rules.js';
import * as T from '../../kit/tricks.js';

export const HANDS = 3, HEARTS = 1, QUEEN = 11; // card 11 is the Queen of spades
// 13 cards each for up to four players; more players share the pack evenly, with its lowest cards left out.
export const sizeFor = (players) => Math.min(13, Math.floor(52 / players));
export const cost = (card) => (suitOf(card) === HEARTS ? 1 : card === QUEEN ? 13 : 0);
const costOf = (cards) => cards.reduce((n, card) => n + cost(card), 0);

// phase: 'play', then 'scored' (the points of the hand are in `results`). Scores count against you.
export function newGame(players, rnd = Math.random, hands = HANDS, size = sizeFor(players)) {
  const zero = () => Array(players).fill(0);
  const g = { players, rnd, hands, size, deal: 0, dealer: players - 1, scores: zero(), hearts: zero(), queens: zero(), over: false };
  nextDeal(g);
  return g;
}

// The deal moves one seat on, and the player after the dealer leads.
export function nextDeal(g) {
  g.deal++;
  g.dealer = (g.dealer + 1) % g.players;
  g.results = null;
  g.moon = null;
  g.hand = T.newHand(T.dealHands(g.players, g.size, g.rnd), (g.dealer + 1) % g.players);
  g.phase = 'play';
}

// The points a player has taken in this hand so far.
export const taken = (g, who) => costOf(g.hand.took[who]);

// Returns what kit/tricks.js returns: null, { done: false } or { done: true, winner }. The last trick scores the
// hand. A player who took every point there was has shot the moon: they score nothing, and everyone else the lot.
export function play(g, who, card) {
  if (g.phase !== 'play') return null;
  const res = T.play(g.hand, who, card);
  if (!res || !g.hand.over) return res;
  const pts = g.hand.took.map(costOf), all = pts.reduce((a, b) => a + b, 0), moon = all ? pts.indexOf(all) : -1;
  g.moon = moon < 0 ? null : moon;
  g.results = pts.map((n, i) => (moon < 0 ? n : i === moon ? 0 : all));
  g.results.forEach((n, i) => { g.scores[i] += n; });
  g.hand.took.forEach((cards, i) => { g.hearts[i] += cards.filter((card) => suitOf(card) === HEARTS).length; g.queens[i] += cards.includes(QUEEN) ? 1 : 0; });
  g.phase = 'scored';
  g.over = g.deal >= g.hands;
  return res;
}

// The host skips a player who has wandered off: their lowest card that is allowed is played for them.
// Returns null when there is nothing to skip, else { who, card, res }.
export function skip(g) {
  const who = g.hand.turn, card = g.phase === 'play' ? T.auto(g.hand) : null, res = card === null ? null : play(g, who, card);
  return res && { who, card, res };
}
