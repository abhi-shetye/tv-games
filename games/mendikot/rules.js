// Mendikot (Mindi, Dehla Pakad): four players in two pairs, partners across the table. The pair that takes more
// of the four tens wins the deal, and the first pair to win two deals wins. The trump is "cut": the first card
// that cannot follow suit makes its suit the trump.
// Pure rules: no DOM and no timers, so Node can test them (test/card-games.test.js).
import { rankOf, suitOf } from '../../kit/rules.js';
import * as T from '../../kit/tricks.js';

export const PLAYERS = 4, NEED = 2, TEN = 9; // a rank counts from 0 (the Ace), so a ten has rank 9
export const pairOf = (who) => who % 2; // seats 0 and 2 play seats 1 and 3
export const isTen = (card) => rankOf(card) === TEN;

// phase: 'play', then 'scored' (who won the deal is in `result`). wins: the deals each pair has won.
// tens and tricks: what each player has taken in the whole game, for the results.
export function newGame(rnd = Math.random, size = 13, need = NEED) {
  const g = { rnd, size, need, deal: 0, dealer: PLAYERS - 1, wins: [0, 0], tens: [0, 0, 0, 0], tricks: [0, 0, 0, 0], over: false, winner: null };
  nextDeal(g);
  return g;
}

// The deal moves one seat on, and the player after the dealer leads. There is no trump until a card cuts.
export function nextDeal(g) {
  g.deal++;
  g.dealer = (g.dealer + 1) % PLAYERS;
  g.result = null;
  g.cut = null; // who set the trump
  g.hand = T.newHand(T.dealHands(PLAYERS, g.size, g.rnd), (g.dealer + 1) % PLAYERS);
  g.phase = 'play';
}

// What each pair has in this deal so far: [pair 0, pair 1].
export const tensOf = (g) => [0, 1].map((pair) => g.hand.took.reduce((n, cards, who) => n + (pairOf(who) === pair ? cards.filter(isTen).length : 0), 0));
export const tricksOf = (g) => [0, 1].map((pair) => g.hand.won.reduce((n, won, who) => n + (pairOf(who) === pair ? won : 0), 0));

// Returns null when the play is not allowed, else what kit/tricks.js returns with cut: true when this card set
// the trump. The last trick settles the deal: more tens wins it, and with the same number of tens more tricks.
export function play(g, who, card) {
  if (g.phase !== 'play' || !T.legal(g.hand, who).includes(card)) return null;
  const h = g.hand, cut = h.trump === null && h.trick.length > 0 && suitOf(card) !== suitOf(h.trick[0][1]);
  if (cut) { h.trump = suitOf(card); g.cut = who; }
  const res = { ...T.play(h, who, card), cut };
  if (!h.over) return res;
  const tens = tensOf(g), tricks = tricksOf(g);
  const pair = tens[0] !== tens[1] ? Number(tens[1] > tens[0]) : tricks[0] !== tricks[1] ? Number(tricks[1] > tricks[0]) : pairOf(res.winner);
  g.result = { pair, tens, tricks, mendikot: tens[pair] === 4 };
  h.took.forEach((cards, i) => { g.tens[i] += cards.filter(isTen).length; g.tricks[i] += h.won[i]; });
  g.wins[pair]++;
  g.phase = 'scored';
  if (g.wins[pair] >= g.need) { g.over = true; g.winner = pair; }
  return res;
}

// The host skips a player who has wandered off: their lowest card that is allowed is played for them.
// Returns null when there is nothing to skip, else { who, card, res }.
export function skip(g) {
  const who = g.hand.turn, card = g.phase === 'play' ? T.auto(g.hand) : null, res = card === null ? null : play(g, who, card);
  return res && { who, card, res };
}
