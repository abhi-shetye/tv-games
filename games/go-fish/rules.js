// Go Fish: ask another player for a rank you hold. They hand over every card of it, or you "go fish" in the
// pond. Four of a rank is a book, and the most books wins.
// Pure rules: no DOM and no timers, so Node can test them (test/card-games.test.js).
import { shuffle, deck, rankOf } from '../../kit/rules.js';

// ranks: play with the Ace up to this many ranks (a short game for the test page uses fewer).
// size: the cards in a hand, 7 for two or three players and 5 for more.
export function newGame(players, rnd = Math.random, ranks = 13, size = players <= 3 ? 7 : 5) {
  const stock = shuffle(deck().filter((card) => rankOf(card) < ranks), rnd);
  const zero = () => Array(players).fill(0);
  // books: the ranks each player has laid down. won: cards taken from others. fished: cards drawn from the pond.
  const s = { hands: Array.from({ length: players }, () => stock.splice(0, size)), stock, books: Array.from({ length: players }, () => []), turn: 0, ranks, over: false, won: zero(), fished: zero() };
  s.hands.forEach((_, who) => lay(s, who));
  settle(s, true);
  return s;
}

// Four cards of a rank leave the hand as a book. Returns the ranks that were laid down.
function lay(s, who) {
  const made = [...new Set(s.hands[who].map(rankOf))].filter((rank) => s.hands[who].filter((card) => rankOf(card) === rank).length === 4);
  s.hands[who] = s.hands[who].filter((card) => !made.includes(rankOf(card)));
  s.books[who].push(...made);
  return made;
}

// After a move. The game is over when every book is made. A player with no cards takes one from the pond while
// it lasts; when it is empty they are out of the asking. again: the player on turn goes again if they hold a card.
function settle(s, again) {
  if (s.books.flat().length === s.ranks) { s.over = true; return; }
  for (const hand of s.hands) if (!hand.length && s.stock.length) hand.push(s.stock.pop());
  const n = s.hands.length;
  for (let k = again ? 0 : 1; k <= n; k++) if (s.hands[(s.turn + k) % n].length) { s.turn = (s.turn + k) % n; return; }
}

// The players `who` may ask now (anyone else who holds a card), and the ranks they may ask for (the ones they hold).
export const targets = (s, who) => (s.over || who !== s.turn ? [] : s.hands.flatMap((hand, i) => (i !== who && hand.length ? [i] : [])));
export const ranksOf = (s, who) => [...new Set(s.hands[who].map(rankOf))].sort((a, b) => a - b);

// Returns null when the ask is not allowed. Else { got, drew, lucky, books }: got is how many cards were handed
// over; with none the asker fishes: drew is the card from the pond (null when it is empty) and lucky says it was
// the rank asked for. A catch or a lucky draw gives another turn. books: the ranks the asker laid down.
export function ask(s, who, target, rank) {
  if (!targets(s, who).includes(target) || !ranksOf(s, who).includes(rank)) return null;
  const give = s.hands[target].filter((card) => rankOf(card) === rank);
  let drew = null;
  if (give.length) {
    s.hands[target] = s.hands[target].filter((card) => rankOf(card) !== rank);
    s.hands[who].push(...give);
    s.won[who] += give.length;
  } else if (s.stock.length) {
    drew = s.stock.pop();
    s.hands[who].push(drew);
    s.fished[who]++;
  }
  const lucky = drew !== null && rankOf(drew) === rank, books = lay(s, who);
  settle(s, give.length > 0 || lucky);
  return { got: give.length, drew, lucky, books };
}

// The host skips the player on turn, who has wandered off: the turn moves on. Returns who was skipped, or null.
export function skip(s) {
  if (s.over) return null;
  const who = s.turn;
  settle(s, false);
  return who;
}
