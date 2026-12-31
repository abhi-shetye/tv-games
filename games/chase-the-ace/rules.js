// Chase the Ace: the rules. No DOM here, so Node can test them.
// One card each. In turn, from the player after the dealer, each player keeps their card or swaps it, unseen,
// with the next player's. A King blocks the swap and is turned face up. The dealer plays last and swaps with the
// top of the deck. Then every card is turned: the lowest card takes a strike (the Ace is the lowest of all), and
// equal lowest cards take one each. After six deals the fewest strikes win.
import { shuffle, deck, rankOf } from '../../kit/rules.js';

export const ROUNDS = 6;
const KING = 12;

// Players are seats 0..n-1. The deal passes to the next seat every round.
function deal(s) {
  const cards = shuffle(deck(), s.rnd);
  s.round++;
  s.dealer = (s.round - 1) % s.n;
  s.cards = cards.splice(0, s.n);
  s.deck = cards;
  s.turn = (s.dealer + 1) % s.n;
  s.did = Array(s.n).fill(null); // what each player did this deal: 'kept', 'swapped' or 'blocked'
  s.kings = []; // the seats whose King is face up: it blocked a swap
  s.shown = false; // every card is face up: the deal is over
  s.losers = [];
}

export function newGame(players, rnd = Math.random, rounds = ROUNDS) {
  const zero = () => Array(players).fill(0);
  const s = { n: players, rnd, rounds, round: 0, strikes: zero(), swaps: zero(), keeps: zero(), over: false };
  deal(s);
  return s;
}

// The player on turn keeps their card (swap = false) or swaps it with the next player's; the dealer swaps with the
// deck. Returns null if it is not their move, else { did, with: the seat asked to swap or null, losers: the seats
// that take a strike, once the dealer has played, or null }.
export function act(s, who, swap) {
  if (s.shown || who !== s.turn || typeof swap !== 'boolean') return null;
  const next = (who + 1) % s.n, dealer = who === s.dealer;
  let did = 'kept';
  if (swap && dealer) { s.cards[who] = s.deck.pop(); did = 'swapped'; }
  else if (swap && rankOf(s.cards[next]) === KING) { s.kings.push(next); did = 'blocked'; }
  else if (swap) { [s.cards[who], s.cards[next]] = [s.cards[next], s.cards[who]]; did = 'swapped'; }
  s.did[who] = did;
  (did === 'swapped' ? s.swaps : s.keeps)[who]++;
  if (!dealer) { s.turn = next; return { did, with: swap ? next : null, losers: null }; }
  // The dealer was last: every card is turned.
  const low = Math.min(...s.cards.map(rankOf));
  s.losers = s.cards.flatMap((card, i) => (rankOf(card) === low ? [i] : []));
  for (const i of s.losers) s.strikes[i]++;
  Object.assign(s, { shown: true, turn: null, over: s.round >= s.rounds });
  return { did, with: null, losers: s.losers };
}

// The next deal, once the cards of this one are turned. False after the last deal.
export function next(s) {
  if (s.over || !s.shown) return false;
  deal(s);
  return true;
}

// The host skips the player on turn: they keep their card.
export const skip = (s) => (s.turn == null ? null : { who: s.turn, res: act(s, s.turn, false) });
