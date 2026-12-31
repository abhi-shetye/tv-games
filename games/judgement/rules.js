// Judgement (Oh Hell, Kachuful): bid how many tricks you will take, and take exactly that many. Five deals with
// one card fewer each time, and a new trump for each deal.
// Pure rules: no DOM and no timers, so Node can test them (test/card-games.test.js).
import { deck } from '../../kit/rules.js';
import * as T from '../../kit/tricks.js';

export const SIZES = [5, 4, 3, 2, 1]; // the cards in a hand, deal by deal
export const TRUMPS = [0, 2, 3, 1, null]; // spades, diamonds, clubs, hearts, then a deal with no trump

// phase: 'bid' (in turn, the dealer last), 'play', then 'scored' (the deal's points are in `results`).
export function newGame(players, rnd = Math.random, sizes = SIZES) {
  const zero = () => Array(players).fill(0);
  const g = { players, rnd, sizes, deal: 0, dealer: players - 1, scores: zero(), made: zero(), tricks: zero(), over: false };
  nextDeal(g);
  return g;
}

// The deal moves one seat on. The cards come from the whole pack, so nobody knows which ones are out.
// The player after the dealer bids first and leads.
export function nextDeal(g) {
  g.deal++;
  g.dealer = (g.dealer + 1) % g.players;
  g.size = g.sizes[g.deal - 1];
  g.trump = TRUMPS[(g.deal - 1) % TRUMPS.length];
  g.bids = Array(g.players).fill(null);
  g.results = null;
  g.bidder = (g.dealer + 1) % g.players;
  g.hand = T.newHand(T.dealHands(g.players, g.size, g.rnd, deck()), g.bidder, g.trump);
  g.phase = 'bid';
}

// The bids player `who` may make now: 0 up to the cards in a hand. The dealer bids last and may not bring the
// bids to exactly the number of tricks, so at least one player must miss.
export function bidsFor(g, who) {
  if (g.phase !== 'bid' || who !== g.bidder) return [];
  const sofar = g.bids.reduce((a, b) => a + (b ?? 0), 0);
  return Array.from({ length: g.size + 1 }, (_, n) => n).filter((n) => who !== g.dealer || sofar + n !== g.size);
}

export function bid(g, who, n) {
  if (!bidsFor(g, who).includes(n)) return false;
  g.bids[who] = n;
  if (who === g.dealer) g.phase = 'play';
  else g.bidder = (who + 1) % g.players;
  return true;
}

// Exactly what you bid scores 10 and the bid; anything else scores nothing.
export const points = (said, won) => (said === won ? 10 + said : 0);

// Returns what kit/tricks.js returns: null, { done: false } or { done: true, winner }. The last trick scores the deal.
export function play(g, who, card) {
  if (g.phase !== 'play') return null;
  const res = T.play(g.hand, who, card);
  if (!res || !g.hand.over) return res;
  g.results = g.bids.map((said, i) => points(said, g.hand.won[i]));
  g.results.forEach((pts, i) => { g.scores[i] += pts; g.tricks[i] += g.hand.won[i]; if (pts) g.made[i]++; });
  g.phase = 'scored';
  g.over = g.deal >= g.sizes.length;
  return res;
}

// The host skips a player who has wandered off: the lowest bid that is allowed is made for the bidder, or the
// lowest card that is allowed is played for the player on turn.
// Returns null when there is nothing to skip, else { who, bid } or { who, card, res }.
export function skip(g) {
  if (g.phase === 'bid') { const who = g.bidder, n = bidsFor(g, who)[0]; bid(g, who, n); return { who, bid: n }; }
  const who = g.hand.turn, card = g.phase === 'play' ? T.auto(g.hand) : null, res = card === null ? null : play(g, who, card);
  return res && { who, card, res };
}
