// Old Maid: take a card, unseen, from the hand before yours and lay down any pair it makes. One Queen has no
// partner, and whoever is left holding her has lost.
// Pure rules: no DOM and no timers, so Node can test them (test/card-games.test.js).
import { shuffle, deck, rankOf } from '../../kit/rules.js';

export const QUEEN = 11, LEFT_OUT = 50; // the Queen of clubs stays in the box, so three Queens are in the game

// ranks: play with this many ranks, counted down from the King (a short game for the test page uses fewer).
// Every card is dealt, and the pairs in the first hands are laid down at once.
// out: the players with no cards left, in the order they got rid of them. pairs and draws: counts for the results.
export function newGame(players, rnd = Math.random, ranks = 13) {
  const zero = () => Array(players).fill(0);
  const s = { hands: Array.from({ length: players }, () => []), rnd, turn: 0, out: [], pairs: zero(), draws: zero(), over: false, loser: null };
  shuffle(deck().filter((card) => rankOf(card) >= 13 - ranks && card !== LEFT_OUT), rnd).forEach((card, i) => s.hands[i % players].push(card));
  s.hands.forEach((_, who) => shed(s, who));
  settle(s, players - 1);
  return s;
}

// Two cards of a rank leave the hand as a pair. Returns the ranks that were laid down.
function shed(s, who) {
  const made = [];
  for (const rank of new Set(s.hands[who].map(rankOf))) {
    const same = s.hands[who].filter((card) => rankOf(card) === rank);
    for (let k = 0; k + 1 < same.length; k += 2) { made.push(rank); s.hands[who].splice(s.hands[who].indexOf(same[k]), 1); s.hands[who].splice(s.hands[who].indexOf(same[k + 1]), 1); }
  }
  s.pairs[who] += made.length;
  return made;
}

// After a move by `who`: players whose hand is empty are out, and the next player with cards is on turn.
// When one player is left, they hold the odd Queen and the game is over.
function settle(s, who) {
  const n = s.hands.length;
  for (let k = 0; k < n; k++) { const i = (who + k) % n; if (!s.hands[i].length && !s.out.includes(i)) s.out.push(i); }
  const left = s.hands.flatMap((hand, i) => (hand.length ? [i] : []));
  if (left.length < 2) { s.over = true; s.loser = left[0] ?? null; return; }
  for (let k = 1; k <= n; k++) if (s.hands[(who + k) % n].length) { s.turn = (who + k) % n; return; }
}

// The player whose cards the player on turn takes from: the one before them who still holds cards.
export function source(s) {
  const n = s.hands.length;
  for (let k = 1; k < n; k++) if (s.hands[(s.turn - k + n) % n].length) return (s.turn - k + n) % n;
  return null;
}

// Player `who` takes the card at place `at` of the source's hand. Returns null when that is not allowed, else
// { from, card, pair }: pair is the rank laid down, or null. The card goes into the hand at a random place, so
// nobody can follow it from hand to hand.
export function draw(s, who, at) {
  const from = s.over || who !== s.turn ? null : source(s);
  if (from === null || !Number.isInteger(at) || at < 0 || at >= s.hands[from].length) return null;
  const [card] = s.hands[from].splice(at, 1);
  s.hands[who].splice(Math.floor(s.rnd() * (s.hands[who].length + 1)), 0, card);
  s.draws[who]++;
  const [pair = null] = shed(s, who);
  settle(s, who);
  return { from, card, pair };
}

// The host skips the player on turn, who has wandered off: a card is taken for them at random.
// Returns null when the game is over, else { who, ...what draw returns }.
export function skip(s) {
  if (s.over) return null;
  const who = s.turn;
  return { who, ...draw(s, who, Math.floor(s.rnd() * s.hands[source(s)].length)) };
}
