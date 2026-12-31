// Sevens: all 52 cards are dealt. Each suit grows on the table from its 7, down to the Ace and up to the King,
// and the first player to play every card wins.
// Pure rules: no DOM and no timers, so Node can test them (test/more-cards.test.js).
import { shuffle, deck, rankOf, suitOf } from '../../kit/rules.js';

export const SEVEN = 6; // a rank counts from 0 (the Ace), so a 7 has rank 6
export const OPENER = 13 + SEVEN; // the 7 of hearts: the player who holds it plays it first

// stopAt: the game also ends when a player is down to this many cards (a short game for the test page).
export function newGame(players, rnd = Math.random, stopAt = 0) {
  const hands = Array.from({ length: players }, () => []);
  shuffle(deck(), rnd).forEach((card, i) => hands[i % players].push(card));
  // low and high: for each suit the two ends of its run on the table, as ranks; null until its 7 is down.
  // last: the card played last. passes: how many players in a row have passed since then.
  return {
    hands, low: [null, null, null, null], high: [null, null, null, null], turn: hands.findIndex((hand) => hand.includes(OPENER)),
    last: null, passes: 0, stopAt, over: false, winner: null,
  };
}

export const onTable = (s, card) => s.low[suitOf(card)] != null && rankOf(card) >= s.low[suitOf(card)] && rankOf(card) <= s.high[suitOf(card)];

// Does this card fit the table now? The 7 of hearts comes first; after it any 7, or the next card at either end of a run.
export function fits(s, card) {
  if (s.last == null) return card === OPENER;
  const suit = suitOf(card), rank = rankOf(card);
  return s.low[suit] == null ? rank === SEVEN : rank === s.low[suit] - 1 || rank === s.high[suit] + 1;
}

// The cards player `who` may play now.
export const playable = (s, who) => (s.over || who !== s.turn ? [] : s.hands[who].filter((card) => fits(s, card)));

function move(s, passed) {
  s.passes = passed ? s.passes + 1 : 0;
  s.turn = (s.turn + 1) % s.hands.length;
}

// Returns null when the play is not allowed, else { left }: the cards the player still holds.
export function play(s, who, card) {
  if (!playable(s, who).includes(card)) return null;
  const suit = suitOf(card), rank = rankOf(card);
  s.hands[who].splice(s.hands[who].indexOf(card), 1);
  s.low[suit] = Math.min(s.low[suit] ?? rank, rank);
  s.high[suit] = Math.max(s.high[suit] ?? rank, rank);
  s.last = card;
  const left = s.hands[who].length;
  if (!left || left <= s.stopAt) { s.over = true; s.winner = who; } else move(s, false);
  return { left };
}

// A player with no card that fits passes. A player who can play must play: their pass is refused.
export function pass(s, who) {
  if (s.over || who !== s.turn || playable(s, who).length) return false;
  move(s, true);
  return true;
}

// The host skips the player on turn, who has wandered off: they pass, even with a card that fits. But when
// nobody else can play (or everyone else has just passed), the table would stand still for good, so the first
// card that fits is played for them. Returns null when the game is over, else { who, card }: card is null for a pass.
export function skip(s) {
  if (s.over) return null;
  const who = s.turn, [card] = playable(s, who);
  const stuck = s.passes >= s.hands.length - 1 || s.hands.every((hand, i) => i === who || !hand.some((c) => fits(s, c)));
  if (card == null || !stuck) { move(s, true); return { who, card: null }; }
  play(s, who, card);
  return { who, card };
}
