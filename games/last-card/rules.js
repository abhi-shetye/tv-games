// Last Card: get rid of your cards by matching the suit or the number of the card on top of the pile.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).
import { shuffle } from '../../kit/rules.js';

export const SUITS = ['circles', 'squares', 'triangles', 'diamonds'];
export const SKIP = 10, FLIP = 11, PLUS = 12, WILD = 13;
const RANK_NAMES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Skip', 'Flip', 'Plus Two', 'Wild'];

// The pack, 104 cards: in each suit one 0 and two each of 1 to 9, Skip, Flip and Plus Two; and four Wilds.
// A card is its place in this list.
export const CARDS = [];
for (let suit = 0; suit < 4; suit++) for (let rank = 0; rank <= PLUS; rank++) for (let k = 0; k < (rank ? 2 : 1); k++) CARDS.push({ suit, rank });
for (let k = 0; k < 4; k++) CARDS.push({ suit: null, rank: WILD });

export const nameOf = (id) => (CARDS[id].rank === WILD ? 'Wild' : `${RANK_NAMES[CARDS[id].rank]} of ${SUITS[CARDS[id].suit]}`);

export function newGame(players, rnd = Math.random, deal = 7) {
  const stock = shuffle(CARDS.map((_, id) => id), rnd);
  const hands = Array.from({ length: players }, () => stock.splice(0, deal));
  const [first] = stock.splice(stock.findIndex((id) => CARDS[id].rank <= 9), 1); // the first card up is always a plain number
  // suit: the suit to match (a Wild's player names it). drew: the card the player to move has just drawn, if any.
  return { hands, stock, pile: [first], suit: CARDS[first].suit, turn: 0, dir: 1, drew: null, over: false, winner: null };
}

export const top = (s) => s.pile[s.pile.length - 1];
const fits = (s, id) => CARDS[id].rank === WILD || CARDS[id].suit === s.suit || CARDS[id].rank === CARDS[top(s)].rank;

// The cards player `who` may play now. After drawing, only the card just drawn.
export function playable(s, who) {
  if (s.over || who !== s.turn) return [];
  return (s.drew != null ? [s.drew] : s.hands[who]).filter((id) => fits(s, id));
}

const seat = (s, steps) => { const n = s.hands.length; return (((s.turn + s.dir * steps) % n) + n) % n; };
const move = (s, steps) => { s.turn = seat(s, steps); s.drew = null; };

// Player `who` takes n cards from the stock. When the stock runs out, the pile is turned over, all but its top card.
function take(s, who, n, rnd) {
  const got = [];
  for (let k = 0; k < n; k++) {
    if (!s.stock.length) {
      const keep = s.pile.pop();
      s.stock = shuffle(s.pile, rnd);
      s.pile = [keep];
    }
    if (!s.stock.length) break; // every other card is in somebody's hand
    got.push(s.stock.pop());
  }
  s.hands[who].push(...got);
  return got;
}

// Returns null when the play is not allowed, else { rank, left, hit }: left = cards the player still holds,
// hit = the player a Skip or a Plus Two landed on (or null).
export function play(s, who, id, suit, rnd = Math.random) {
  if (!playable(s, who).includes(id)) return null;
  const { rank } = CARDS[id];
  if (rank === WILD && !(Number.isInteger(suit) && suit >= 0 && suit < 4)) return null;
  s.hands[who].splice(s.hands[who].indexOf(id), 1);
  s.pile.push(id);
  s.suit = rank === WILD ? suit : CARDS[id].suit;
  const left = s.hands[who].length;
  if (!left) { s.over = true; s.winner = who; s.drew = null; return { rank, left, hit: null }; }
  let hit = null;
  if (rank === FLIP) s.dir = -s.dir;
  if (rank === SKIP || rank === PLUS || (rank === FLIP && s.hands.length === 2)) hit = seat(s, 1); // with two players a Flip is a Skip
  if (rank === PLUS) take(s, hit, 2, rnd);
  move(s, hit == null ? 1 : 2);
  return { rank, left, hit };
}

// Draw one card. If it cannot be played the turn passes; if it can, the player may play it or pass.
// Returns null when drawing is not allowed, else { card, passed }.
export function draw(s, who, rnd = Math.random) {
  if (s.over || who !== s.turn || s.drew != null) return null;
  const [card] = take(s, who, 1, rnd);
  const passed = card == null || !fits(s, card);
  if (passed) move(s, 1);
  else s.drew = card;
  return { card: card ?? null, passed };
}

// Keep the card you drew, or (for the host) skip a player who is not there.
export function pass(s, who) {
  if (s.over || who !== s.turn) return false;
  move(s, 1);
  return true;
}
