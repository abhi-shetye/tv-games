// What the trick-taking card games share (Call Break, Hearts, Judgement, Mendikot): the deal, which cards a
// player may play, and who takes a trick. Pure rules: no DOM and no timers, so Node can test them
// (test/card-games.test.js). What these games look like is in kit/tricktable.js.
import { shuffle, deck, rankOf, suitOf } from './rules.js';

// In these games the Ace is the highest card: 0 for a Two, up to 12 for an Ace.
export const power = (card) => (rankOf(card) + 12) % 13;
export const lowest = (cards) => cards.reduce((a, b) => (power(b) < power(a) ? b : a));

// The pack for a deal of `count` cards. The lowest cards are left out: clubs first and spades last.
export const pack = (count) => deck().sort((a, b) => power(b) - power(a) || suitOf(a) - suitOf(b)).slice(0, count);

// `size` cards for each player, from a pack with its lowest cards left out (or from the cards you pass).
export function dealHands(players, size, rnd = Math.random, cards = pack(players * size)) {
  const mixed = shuffle(cards, rnd);
  return Array.from({ length: players }, (_, i) => mixed.slice(i * size, (i + 1) * size));
}

// A hand in play. hands: each player's cards. leader: who plays first. trump: a suit (0 to 3), or null for none.
// trick: the cards on the table as [who, card], in the order they were played. won: the tricks each player has.
// took: the cards each player has taken. last: the trick taken last, { trick, winner }, so the table can look at it.
export const newHand = (hands, leader, trump = null) => ({
  hands, turn: leader, trump, trick: [], won: hands.map(() => 0), took: hands.map(() => []), last: null, over: false,
});

// The cards player `who` may play now: any card to lead, and after that the suit that was led if they hold it.
export function legal(s, who) {
  if (s.over || who !== s.turn) return [];
  const hand = s.hands[who];
  if (!s.trick.length) return [...hand];
  const same = hand.filter((card) => suitOf(card) === suitOf(s.trick[0][1]));
  return same.length ? same : [...hand];
}

// Who takes the trick: the highest trump, or with no trump in it the highest card of the suit that was led.
export function winnerOf(trick, trump) {
  const led = suitOf(trick[0][1]);
  const worth = (card) => (suitOf(card) === trump ? 100 : suitOf(card) === led ? 0 : -100) + power(card);
  return trick.reduce((best, play) => (worth(play[1]) > worth(best[1]) ? play : best))[0];
}

// Returns null when the play is not allowed; else { done: false }, or { done: true, winner } when it ends a trick.
// The winner of a trick leads the next one.
export function play(s, who, card) {
  if (!legal(s, who).includes(card)) return null;
  s.hands[who].splice(s.hands[who].indexOf(card), 1);
  s.trick.push([who, card]);
  if (s.trick.length < s.hands.length) { s.turn = (who + 1) % s.hands.length; return { done: false }; }
  const winner = winnerOf(s.trick, s.trump);
  s.won[winner]++;
  s.took[winner].push(...s.trick.map(([, c]) => c));
  s.last = { trick: s.trick, winner };
  s.trick = [];
  s.turn = winner;
  s.over = !s.hands[winner].length;
  return { done: true, winner };
}

// The card that is played for a player who has wandered off: their lowest card that is allowed. null when nobody is on turn.
export function auto(s) {
  const cards = legal(s, s.turn);
  return cards.length ? lowest(cards) : null;
}
