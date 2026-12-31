// Call Break: everyone calls how many tricks they will take, then the hand is played with spades as trump.
// Make your call and it scores; miss it and you lose it. Three deals.
// Pure rules: no DOM and no timers, so Node can test them (test/card-games.test.js).
import * as T from '../../kit/tricks.js';

export const DEALS = 3, SPADES = 0;
// 13 cards each for up to four players; more players share the pack evenly, with its lowest cards left out.
export const sizeFor = (players) => Math.min(13, Math.floor(52 / players));

// phase: 'call' (everyone calls at once, in secret), 'play', then 'scored' (the deal's points are in `results`).
export function newGame(players, rnd = Math.random, deals = DEALS, size = sizeFor(players)) {
  const zero = () => Array(players).fill(0);
  const g = { players, rnd, deals, size, deal: 0, dealer: players - 1, scores: zero(), made: zero(), tricks: zero(), over: false };
  nextDeal(g);
  return g;
}

// The deal moves one seat on, and the player after the dealer leads.
export function nextDeal(g) {
  g.deal++;
  g.dealer = (g.dealer + 1) % g.players;
  g.calls = Array(g.players).fill(null);
  g.results = null;
  g.hand = T.newHand(T.dealHands(g.players, g.size, g.rnd), (g.dealer + 1) % g.players, SPADES);
  g.phase = 'call';
}

// A call is 1 to the number of cards in a hand, made once. When the last call is in, play starts.
export function call(g, who, n) {
  if (g.phase !== 'call' || !Number.isInteger(who) || g.calls[who] !== null || !Number.isInteger(n) || n < 1 || n > g.size) return false;
  g.calls[who] = n;
  if (g.calls.every((c) => c !== null)) g.phase = 'play';
  return true;
}

// What a deal scores: 10 for each trick you called and 1 for each trick over it, or minus 10 for each trick
// you called when you fall short.
export const points = (called, won) => (won >= called ? called * 10 + won - called : -called * 10);

// Returns what kit/tricks.js returns: null, { done: false } or { done: true, winner }. The last trick scores the deal.
export function play(g, who, card) {
  if (g.phase !== 'play') return null;
  const res = T.play(g.hand, who, card);
  if (!res || !g.hand.over) return res;
  g.results = g.calls.map((called, i) => points(called, g.hand.won[i]));
  g.results.forEach((pts, i) => { g.scores[i] += pts; g.tricks[i] += g.hand.won[i]; if (pts > 0) g.made[i]++; });
  g.phase = 'scored';
  g.over = g.deal >= g.deals;
  return res;
}

// The host skips a player who has wandered off. While the calls come in, everyone who has not called calls 1.
// In play the lowest card that is allowed is played for the player on turn.
// Returns null when there is nothing to skip, else { called: [who, ...] } or { who, card, res }.
export function skip(g) {
  if (g.phase === 'call') {
    const called = g.calls.flatMap((c, i) => (c === null ? [i] : []));
    for (const i of called) call(g, i, 1);
    return { called };
  }
  const who = g.hand.turn, card = T.auto(g.hand), res = card === null ? null : play(g, who, card);
  return res && { who, card, res };
}
