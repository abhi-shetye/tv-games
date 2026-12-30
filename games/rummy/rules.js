// Rummy: draw a card, discard a card, and be the first whose seven cards all sit in sets and runs.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).
import { shuffle, deck, rankOf, suitOf, isJoker } from '../../kit/rules.js';

export const HAND = 7;
export const ROUNDS = 15; // if nobody is out after this many turns each, the fewest loose points win

// What a card costs when it is left loose at the end: ace 1, the pictures 10, a joker nothing.
export const points = (card) => (isJoker(card) ? 0 : Math.min(10, rankOf(card) + 1));

// Is this group a meld? A set: three or four of one rank, all of different suits. A run: three or more of one
// suit in a row; the ace is low (A 2 3) or high (Q K A). A joker stands for any card, beside at least two real ones.
export function isMeld(cards) {
  const n = cards.length, real = cards.filter((c) => !isJoker(c));
  if (n < 3 || real.length < 2) return false;
  const ranks = real.map(rankOf), suits = real.map(suitOf);
  if (n <= 4 && ranks.every((r) => r === ranks[0]) && new Set(suits).size === real.length) return true;
  if (!suits.every((x) => x === suits[0]) || new Set(ranks).size !== real.length) return false;
  const inRow = (list) => Math.max(...list) - Math.min(...list) < n;
  return inRow(ranks) || inRow(ranks.map((r) => (r === 0 ? 13 : r)));
}

const byRank = (a, b) => isJoker(a) - isJoker(b) || rankOf(a) - rankOf(b) || a - b;

// The best way to group a hand: { melds, loose, points }, with as few loose points as possible and then as
// few loose cards. Every group of three or more cards is tried; a hand has eight cards at most, so that is cheap.
export function arrange(hand) {
  const n = hand.length, melds = [];
  for (let mask = 7; mask < 1 << n; mask++) {
    const group = hand.filter((_, i) => mask & (1 << i));
    if (group.length >= 3 && isMeld(group)) melds.push(mask);
  }
  let best = { used: 0, picked: [], cost: Infinity };
  (function go(from, used, picked) {
    const loose = hand.filter((_, i) => !(used & (1 << i)));
    const cost = loose.reduce((sum, c) => sum + points(c), 0) * 16 + loose.length;
    if (cost < best.cost) best = { used, picked, cost };
    for (let k = from; k < melds.length; k++) if (!(melds[k] & used)) go(k + 1, used | melds[k], [...picked, melds[k]]);
  })(0, 0, []);
  const loose = hand.filter((_, i) => !(best.used & (1 << i))).sort(byRank);
  return {
    melds: best.picked.map((mask) => hand.filter((_, i) => mask & (1 << i)).sort(byRank)),
    loose, points: loose.reduce((sum, c) => sum + points(c), 0),
  };
}

export function newGame(players, rnd = Math.random, rounds = ROUNDS) {
  const stock = shuffle(deck(2), rnd);
  const hands = Array.from({ length: players }, () => stock.splice(0, HAND));
  // phase: 'draw' then 'discard'. took: the card just taken from the pile, which may not go straight back.
  return { hands, stock, pile: [stock.pop()], turn: 0, phase: 'draw', took: null, round: 0, rounds, over: false, winner: null };
}

// Take the top of the pile (fromPile) or the top of the stock. Returns null when not allowed, else { card }.
export function draw(s, who, fromPile, rnd = Math.random) {
  if (s.over || who !== s.turn || s.phase !== 'draw') return null;
  if (fromPile && !s.pile.length) return null;
  if (!fromPile && !s.stock.length) { // the stock is gone: turn the pile over, all but its top card
    const keep = s.pile.pop();
    s.stock = shuffle(s.pile, rnd);
    s.pile = keep == null ? [] : [keep];
  }
  const card = fromPile ? s.pile.pop() : s.stock.pop();
  s.took = fromPile ? card : null;
  s.hands[who].push(card);
  s.phase = 'discard';
  return { card };
}

const nextTurn = (s) => {
  s.turn = (s.turn + 1) % s.hands.length;
  s.phase = 'draw';
  s.took = null;
  if (s.turn === 0 && ++s.round >= s.rounds) s.over = true; // nobody went out in time
};

// The cards the player to move could discard to go out.
export function outs(s, who) {
  if (s.over || who !== s.turn || s.phase !== 'discard') return [];
  return s.hands[who].filter((card) => card !== s.took && !arrange(s.hands[who].filter((c) => c !== card)).loose.length);
}

// Returns null when not allowed, else { out }: out means every card left is in a meld, and the player wins.
export function discard(s, who, card) {
  if (s.over || who !== s.turn || s.phase !== 'discard' || card === s.took || !s.hands[who].includes(card)) return null;
  s.hands[who].splice(s.hands[who].indexOf(card), 1);
  s.pile.push(card);
  if (!arrange(s.hands[who]).loose.length) { s.over = true; s.winner = who; return { out: true }; }
  nextTurn(s);
  return { out: false };
}

// The host skips a player who is not there: a card they drew goes straight to the pile.
export function pass(s) {
  if (s.over) return;
  if (s.phase === 'discard') s.pile.push(s.hands[s.turn].pop());
  nextTurn(s);
}
