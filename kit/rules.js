// Small helpers for games' rules. No DOM in here, so Node can test the games that use them.

// A shuffled copy (Fisher-Yates). Pass rnd to make it repeatable in a test.
export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Scores to the ranking that ctx.end() wants: groups of ids, best first, equal scores together.
// scores: a Map, or a list of [id, number] pairs. Higher is better.
export function rankBy(scores) {
  const pairs = [...scores];
  return [...new Set(pairs.map(([, n]) => n))].sort((a, b) => b - a)
    .map((n) => pairs.filter(([, s]) => s === n).map(([id]) => id));
}

// What each player did in a game, for the results screen: the second thing ctx.end() takes.
// statsFor(players, (p, i) => ({ Points: 12, Right: '8 of 10' })) -> { [p.id]: { Points: 12, Right: '8 of 10' } }
// Up to three facts a player, the same labels in the same order for everyone; the first is what the game ranks on.
export const statsFor = (players, fact) => Object.fromEntries(players.map((p, i) => [p.id, fact(p, i)]));

// Points for one round among n players: everyone in the best group gets n, the next group n less the players
// ahead of it, and so on down. order: groups of ids, best first. totals: a Map of id -> points, added to.
export function addPoints(totals, order) {
  const n = order.flat().length;
  let ahead = 0;
  for (const group of order) {
    for (const id of group) totals.set(id, (totals.get(id) ?? 0) + n - ahead);
    ahead += group.length;
  }
  return totals;
}

// ---------- playing cards ----------

// A card is a number from 0 to 51: rank = card % 13 (0 is the Ace), suit = floor(card / 13). 52 and 53 are jokers.
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
export const RANK_NAMES = ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King'];

export const rankOf = (card) => card % 13;
export const suitOf = (card) => Math.floor(card / 13);
export const isJoker = (card) => card >= 52;
export const cardName = (card) => (isJoker(card) ? 'Joker' : `${RANK_NAMES[rankOf(card)]} of ${SUITS[suitOf(card)]}`);
export const deck = (jokers = 0) => Array.from({ length: 52 + jokers }, (_, card) => card);
