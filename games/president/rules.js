// President: play one card, or two, three or four of a rank. The next player beats it with as many cards of a
// higher rank, or passes. When everyone has passed, the pile is cleared. The first to play every card wins.
// Pure rules: no DOM and no timers, so Node can test them (test/card-games.test.js).
import { shuffle, deck, rankOf } from '../../kit/rules.js';
import { power } from '../../kit/tricks.js'; // the Ace is the highest card and the Two the lowest

export const article = (rank) => (rank === 0 || rank === 7 ? 'an' : 'a'); // an Ace, an Eight, a King

// Do these cards fit on the pile? One to four cards of one rank; on a pile, as many cards as it has and higher.
export function fits(cards, pile) {
  if (!Array.isArray(cards) || cards.length < 1 || cards.length > 4 || new Set(cards).size !== cards.length) return false;
  if (!cards.every((card) => Number.isInteger(card) && card >= 0 && card < 52 && rankOf(card) === rankOf(cards[0]))) return false;
  return !pile || (cards.length === pile.length && power(cards[0]) > power(pile[0]));
}

// size: the cards in a hand; 0 deals the whole pack, as evenly as it goes (a short game for the test page deals fewer).
// pile: { by, cards }, the cards to beat, or null when the player on turn leads. quiet: passes since the last play.
// out: the players with no cards left, in the order they got rid of them. The holder of the lowest card leads first.
export function newGame(players, rnd = Math.random, size = 0) {
  const cards = shuffle(deck(), rnd), hands = Array.from({ length: players }, () => []), zero = () => Array(players).fill(0);
  (size ? cards.slice(0, players * size) : cards).forEach((card, i) => hands[i % players].push(card));
  const low = hands.flat().reduce((a, b) => (power(b) < power(a) || (power(b) === power(a) && b > a) ? b : a));
  return { hands, turn: hands.findIndex((hand) => hand.includes(low)), pile: null, quiet: 0, out: [], plays: zero(), passes: zero(), over: false };
}

const alive = (s) => s.hands.flatMap((hand, i) => (hand.length ? [i] : []));
function after(s, who) {
  const n = s.hands.length;
  for (let k = 1; k <= n; k++) if (s.hands[(who + k) % n].length) return (who + k) % n;
  return who;
}

// Can player `who` beat the pile (or lead) with something in their hand?
export function canPlay(s, who) {
  if (s.over || who !== s.turn) return false;
  if (!s.pile) return true;
  const need = s.pile.cards.length, hand = s.hands[who];
  return hand.some((card) => power(card) > power(s.pile.cards[0]) && hand.filter((o) => rankOf(o) === rankOf(card)).length >= need);
}

// Returns null when the play is not allowed, else { left, place }: the cards the player still holds, and with
// none left the place they finish in (1 is the President). When one player is left with cards, the game is over.
export function play(s, who, cards) {
  if (s.over || who !== s.turn || !fits(cards, s.pile?.cards) || !cards.every((card) => s.hands[who].includes(card))) return null;
  s.hands[who] = s.hands[who].filter((card) => !cards.includes(card));
  s.pile = { by: who, cards: [...cards] };
  s.quiet = 0;
  s.plays[who]++;
  const left = s.hands[who].length;
  if (!left) s.out.push(who);
  const rest = alive(s);
  if (rest.length < 2) { s.out.push(...rest); s.over = true; } else s.turn = after(s, who);
  return { left, place: left ? null : s.out.indexOf(who) + 1 };
}

// A pass is allowed on a pile, never on a lead. When everyone else has passed, the pile is cleared and the
// player who played last leads; if they are out of cards, the next player does. Returns { cleared }, or null.
export function pass(s, who) {
  if (s.over || who !== s.turn || !s.pile) return null;
  s.quiet++;
  s.passes[who]++;
  const owner = s.pile.by, others = alive(s).filter((i) => i !== owner).length;
  if (s.quiet < others) { s.turn = after(s, who); return { cleared: false }; }
  s.pile = null;
  s.quiet = 0;
  s.turn = s.hands[owner].length ? owner : after(s, owner);
  return { cleared: true };
}

// The host skips the player on turn, who has wandered off: they pass, or on a lead play their lowest card.
// Returns null when the game is over, else { who, card, res }: card is null for a pass.
export function skip(s) {
  if (s.over) return null;
  const who = s.turn;
  if (s.pile) return { who, card: null, res: pass(s, who) };
  const card = s.hands[who].reduce((a, b) => (power(b) < power(a) ? b : a));
  return { who, card, res: play(s, who, [card]) };
}
