// Teen Patti: three cards each, bet with chips, the best hand left standing takes the pot. Chips only; no money.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).
import { shuffle, deck, rankOf, suitOf } from '../../kit/rules.js';

export const BOOT = 10; // what everyone puts in at the start of a hand, and the first stake
export const START = 200; // chips each
export const LOAN = 100; // the house lends this to a player who cannot pay the boot; it counts against them at the end
export const MAX_STAKE = 40; // the stake doubles with each raise, up to this
export const MAX_ROUNDS = 6; // after this many bets each, the cards are shown
export const KINDS = ['High card', 'Pair', 'Colour', 'Sequence', 'Pure sequence', 'Trail'];

// How good three cards are, as a list to compare item by item (bigger is better). The first item is the kind:
// 5 trail (three of a rank), 4 pure sequence (a run in one suit), 3 sequence, 2 colour (one suit), 1 pair, 0 high card.
export function strength(cards) {
  const v = cards.map((c) => (rankOf(c) === 0 ? 14 : rankOf(c) + 1)).sort((a, b) => b - a); // the ace is high
  const flush = cards.every((c) => suitOf(c) === suitOf(cards[0]));
  const low = v[0] === 14 && v[1] === 3 && v[2] === 2; // A 2 3
  const run = low || (v[0] - v[1] === 1 && v[1] - v[2] === 1);
  const runTop = low ? 13.5 : v[0]; // A K Q is the best run, A 2 3 the second best
  if (v[0] === v[2]) return [5, v[0]];
  if (run) return [flush ? 4 : 3, runTop];
  if (flush) return [2, ...v];
  if (v[0] === v[1] || v[1] === v[2]) return [1, v[1], v[0] === v[1] ? v[2] : v[0]];
  return [0, ...v];
}

export function compare(a, b) {
  const x = strength(a), y = strength(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export const newMatch = (players, hands = 5) => ({ chips: Array(players).fill(START), loans: Array(players).fill(0), hand: 0, hands, dealer: -1, round: null, over: false });
export const net = (m) => m.chips.map((c, i) => c - m.loans[i] * LOAN);

// Deal the next hand. Everyone pays the boot; a player who cannot is lent chips by the house.
export function deal(m, rnd = Math.random) {
  const n = m.chips.length, pack = shuffle(deck(), rnd);
  m.hand++;
  m.dealer = (m.dealer + 1) % n;
  for (let i = 0; i < n; i++) {
    if (m.chips[i] < BOOT) { m.chips[i] += LOAN; m.loans[i]++; }
    m.chips[i] -= BOOT;
  }
  m.round = {
    cards: Array.from({ length: n }, () => pack.splice(0, 3)),
    seen: Array(n).fill(false), packed: Array(n).fill(false),
    pot: BOOT * n, stake: BOOT, turn: (m.dealer + 1) % n, bets: 0, winners: null, why: null,
  };
}

export const live = (r) => r.packed.map((gone, i) => (gone ? -1 : i)).filter((i) => i >= 0);

// What the player to move may pay: a blind player pays the stake, a player who has seen their cards twice that.
// raise doubles the stake (null at the top stake); show is there only when two players are left.
export function options(m) {
  const r = m.round, times = r.seen[r.turn] ? 2 : 1;
  return { call: r.stake * times, raise: r.stake * 2 <= MAX_STAKE ? r.stake * 2 * times : null, show: live(r).length === 2 ? r.stake * times : null };
}

function win(m, winners, why) {
  const r = m.round, share = Math.floor(r.pot / winners.length);
  winners.forEach((i, k) => { m.chips[i] += share + (k === 0 ? r.pot - share * winners.length : 0); });
  r.winners = winners;
  r.why = why;
  if (m.hand >= m.hands) m.over = true;
}

// ponytail: no side pots. A player short of chips pays what they have and stays in for the whole pot.
// Add side pots if the chips ever stand for something.
function pay(m, who, amount) {
  const x = Math.min(amount, m.chips[who]);
  m.chips[who] -= x;
  m.round.pot += x;
  return x;
}

function next(m) {
  const r = m.round, n = r.packed.length, start = live(r).length;
  if (++r.bets >= MAX_ROUNDS * start) { // enough betting: the cards are shown and the best hand wins
    const left = live(r), best = left.reduce((a, b) => (compare(r.cards[b], r.cards[a]) > 0 ? b : a));
    return win(m, left.filter((i) => compare(r.cards[i], r.cards[best]) === 0), 'showdown');
  }
  do r.turn = (r.turn + 1) % n; while (r.packed[r.turn]);
}

// what: 'see' (look at your cards; any time, no turn needed), or on your turn 'call', 'raise', 'pack', 'show'.
// Returns null when not allowed, else { paid }.
export function act(m, who, what) {
  const r = m.round;
  if (!r || r.winners || !Number.isInteger(who) || r.packed[who] !== false) return null;
  if (what === 'see') { if (r.seen[who]) return null; r.seen[who] = true; return { paid: 0 }; }
  if (who !== r.turn) return null;
  const opt = options(m);
  let paid = 0;
  if (what === 'pack') {
    r.packed[who] = true;
    const left = live(r);
    if (left.length === 1) win(m, left, 'packed');
    else next(m);
  } else if (what === 'call') { paid = pay(m, who, opt.call); next(m); }
  else if (what === 'raise' && opt.raise != null) { r.stake *= 2; paid = pay(m, who, opt.raise); next(m); }
  else if (what === 'show' && opt.show != null) {
    paid = pay(m, who, opt.show);
    const other = live(r).find((i) => i !== who);
    win(m, [compare(r.cards[who], r.cards[other]) > 0 ? who : other], 'show'); // equal hands: the player who asked loses
  } else return null;
  return { paid };
}
