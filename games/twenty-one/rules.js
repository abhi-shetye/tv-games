// Twenty-One: everyone plays their own hand against the dealer. Draw cards to get close to 21 without going
// over. Chips exist only in this game; no money.
// Pure rules: no DOM and no timers, so Node can test them (test/more-cards.test.js).
import { shuffle, deck, rankOf } from '../../kit/rules.js';

export const HANDS = 7; // hands in one game
export const START = 100; // chips each
export const BET = 10; // what everyone bets on every hand
export const BONUS = 15; // what a 21 with two cards wins
export const LOAN = 100; // the house lends this to a player who cannot pay the bet; it counts against them at the end
export const DEALER_STANDS = 17; // the dealer draws below this and stands on every 17

// What a hand counts: a number card its number, J Q K ten, an Ace 11 or 1, whichever is better.
export function total(cards) {
  let sum = 0, aces = 0;
  for (const card of cards) {
    const rank = rankOf(card);
    sum += rank === 0 ? 11 : Math.min(rank + 1, 10);
    if (rank === 0) aces++;
  }
  for (; sum > 21 && aces; aces--) sum -= 10;
  return sum;
}

export const natural = (cards) => cards.length === 2 && total(cards) === 21;

export const newMatch = (players, hands = HANDS) => ({ chips: Array(players).fill(START), loans: Array(players).fill(0), hand: 0, hands, round: null, over: false });
export const net = (m) => m.chips.map((c, i) => c - m.loans[i] * LOAN);

// Deal the next hand: everyone bets (a player who cannot is lent chips by the house), then two cards each and
// two to the dealer, whose second card stays face down until the end.
// state: 'play' (may hit or stand), 'stand' or 'bust'. A 21 with two cards stands by itself.
// The pack cannot run out: a hand stops at 21 or over, and nine such hands never hold all 52 cards.
export function deal(m, rnd = Math.random) {
  if (m.over || (m.round && !m.round.done)) return false;
  const n = m.chips.length, pack = shuffle(deck(), rnd);
  m.hand++;
  for (let i = 0; i < n; i++) {
    if (m.chips[i] < BET) { m.chips[i] += LOAN; m.loans[i]++; }
    m.chips[i] -= BET;
  }
  const cards = Array.from({ length: n }, () => pack.splice(0, 2));
  m.round = { pack, cards, dealer: pack.splice(0, 2), state: cards.map((c) => (natural(c) ? 'stand' : 'play')), result: null, gain: null, done: false };
  return true;
}

// what: 'hit' (one more card) or 'stand'. Everyone plays at the same time, so there is no turn to check.
// Returns null when not allowed, else { card }: the card drawn, or null for a stand.
export function act(m, who, what) {
  const r = m.round;
  if (!r || r.done || !Number.isInteger(who) || r.state[who] !== 'play') return null;
  if (what === 'stand') { r.state[who] = 'stand'; return { card: null }; }
  if (what !== 'hit') return null;
  const card = r.pack.pop();
  r.cards[who].push(card);
  const sum = total(r.cards[who]);
  if (sum > 21) r.state[who] = 'bust';
  else if (sum === 21) r.state[who] = 'stand'; // no card could make it better
  return { card };
}

// The end of a hand: everyone still playing stands, the dealer turns the hidden card and draws to 17 or more,
// and the bets are paid. result: 'bust', 'natural' (a 21 with two cards that wins), 'win', 'push' (equal: the
// bet comes back) or 'lose'. gain: what the hand did to the player's chips (-10, 0, +10 or +15).
export function settle(m) {
  const r = m.round;
  if (!r || r.done) return null;
  r.state = r.state.map((state) => (state === 'play' ? 'stand' : state));
  while (total(r.dealer) < DEALER_STANDS) r.dealer.push(r.pack.pop());
  const d = total(r.dealer);
  r.result = r.cards.map((cards, i) => {
    const mine = total(cards);
    if (r.state[i] === 'bust') return 'bust';
    if (natural(cards)) return natural(r.dealer) ? 'push' : 'natural';
    if (d > 21 || mine > d) return 'win';
    return mine === d ? 'push' : 'lose';
  });
  r.gain = r.result.map((res) => ({ natural: BONUS, win: BET, push: 0 }[res] ?? -BET));
  r.gain.forEach((gain, i) => { m.chips[i] += BET + gain; }); // the bet was paid at the deal
  r.done = true;
  if (m.hand >= m.hands) m.over = true;
  return r;
}
