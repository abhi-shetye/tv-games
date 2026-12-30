// Bluff, the traditional card game also known as Cheat or I Doubt It.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).
//
// All 52 cards are dealt. On your turn you put 1 to 4 cards face down and claim they are the next rank
// (Aces, then Twos, ... Kings, then Aces again). Anyone else may call bluff before the next play.
// If the cards were not what was claimed, the player takes the whole pile; if they were, the caller does.
// The first player whose last cards survive wins.
import { shuffle, rankBy, RANKS, SUITS, RANK_NAMES as NAMES, rankOf, suitOf, cardName } from '../../kit/rules.js';

export { RANKS, SUITS, rankOf, suitOf, cardName }; // the cards themselves are the kit's
export const rankName = (rank, n = 2) => NAMES[rank] + (n === 1 ? '' : rank === 5 ? 'es' : 's'); // Queen, Queens, Sixes
const inOrder = (a, b) => rankOf(a) - rankOf(b) || a - b;

export function newGame(ids, rnd = Math.random) {
  const hands = Object.fromEntries(ids.map((id) => [id, []]));
  shuffle(Array.from({ length: 52 }, (_, card) => card), rnd).forEach((card, i) => hands[ids[i % ids.length]].push(card));
  for (const id of ids) hands[id].sort(inOrder);
  // last = the play that can still be called: { by, cards, rank }
  return { order: [...ids], hands, pile: [], turn: 0, plays: 0, last: null, winner: null };
}

export const toPlay = (s) => s.order[s.turn];
export const needRank = (s) => s.plays % 13;
// The last player has put down their final cards and nobody has called yet. No new play until that is settled.
export const goingOut = (s) => !!s.last && s.hands[s.last.by].length === 0;

// A play from a phone. Returns false, and changes nothing, when it is not allowed.
export function play(s, id, cards) {
  if (s.winner || goingOut(s) || id !== toPlay(s)) return false;
  if (!Array.isArray(cards) || cards.length < 1 || cards.length > 4 || new Set(cards).size !== cards.length) return false;
  const hand = s.hands[id];
  if (!cards.every((card) => Number.isInteger(card) && hand.includes(card))) return false;
  s.hands[id] = hand.filter((card) => !cards.includes(card));
  s.pile.push(...cards);
  s.last = { by: id, cards: [...cards], rank: needRank(s) };
  s.plays++;
  s.turn = (s.turn + 1) % s.order.length;
  return true;
}

// A player calls bluff on the last play. Returns what happened, or null when there is nothing to call.
export function call(s, id) {
  if (s.winner || !s.last || id === s.last.by || !Object.hasOwn(s.hands, id)) return null;
  const { by, cards, rank } = s.last;
  const lied = cards.some((card) => rankOf(card) !== rank);
  const loser = lied ? by : id;
  const took = s.pile.length;
  s.hands[loser].push(...s.pile);
  s.hands[loser].sort(inOrder);
  s.pile = [];
  s.last = null;
  if (s.hands[by].length === 0) s.winner = by; // their last cards were honest
  return { caller: id, accused: by, cards, rank, lied, loser, took };
}

// Nobody called the final cards in time: that player wins. Returns the winner, if there is one.
export function settle(s) {
  if (!s.winner && goingOut(s)) s.winner = s.last.by;
  return s.winner;
}

// The host skips a player who is away. The rank to claim stays the same for the next player.
export function skip(s) {
  if (s.winner || goingOut(s)) return false;
  s.turn = (s.turn + 1) % s.order.length;
  return true;
}

// Fewest cards first. The winner has none.
export const ranking = (s) => rankBy(s.order.map((id) => [id, -s.hands[id].length]));
