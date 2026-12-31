// Liar's Dice: everyone hides their dice, bids on what the whole table holds, and calls the bluff.
// A bid is "at least n dice on the table show this face". Ones are not wild. Lose a call and you lose a die.
// Pure rules: no DOM and no timers, so Node can test them (test/more-dice.test.js).

export const DICE = 5; // dice each at the start

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
  'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five', 'twenty-six',
  'twenty-seven', 'twenty-eight', 'twenty-nine', 'thirty'];

// "four 5s", "one 6", "no 2s": a bid, or what the table really shows.
export const bidText = (n, face) => `${WORDS[n] ?? n} ${face}${n === 1 ? '' : 's'}`;
export const cap = (text) => text[0].toUpperCase() + text.slice(1);

const rollDice = (count, rnd) => Array.from({ length: count }, () => 1 + Math.floor(rnd() * 6)).sort((a, b) => a - b);

function deal(s, opener, rnd) {
  s.dice = s.left.map((count) => rollDice(count, rnd));
  s.bid = null;
  s.shown = null;
  s.turn = opener;
}

// left[i]: how many dice player i still has. dice[i]: what they show this round (sorted, to read them fast).
// bid: { n, face, by }, or null before the first bid of a round. out: who has lost every die, first out first.
// shown: the result of a call, from the call until the next round is dealt.
export function newGame(n, dice = DICE, rnd = Math.random) {
  const s = { left: Array(n).fill(dice), dice: [], turn: 0, bid: null, out: [], shown: null, winner: null };
  deal(s, 0, rnd);
  return s;
}

export const onTable = (s) => s.left.reduce((a, b) => a + b, 0);

// The next player after `from` who still has dice.
function after(s, from) {
  let i = from;
  do i = (i + 1) % s.left.length; while (!s.left[i]);
  return i;
}

// May (n, face) be bid over `bid` with `total` dice on the table? A raise is more dice of any face, or as many
// dice of a higher face. The phone asks this too, for its picker.
export function raises(bid, total, n, face) {
  if (!Number.isInteger(n) || !Number.isInteger(face) || n < 1 || n > total || face < 1 || face > 6) return false;
  return !bid || n > bid.n || (n === bid.n && face > bid.face);
}

// The lowest bid that may be made now, or null when the bid cannot go higher.
export function lowestRaise(bid, total) {
  if (!bid) return total > 0 ? { n: 1, face: 1 } : null;
  if (bid.face < 6) return { n: bid.n, face: bid.face + 1 };
  return bid.n < total ? { n: bid.n + 1, face: 1 } : null;
}

const live = (s, who) => s.winner == null && !s.shown && who === s.turn;

// Player `who` bids. Returns the bid, or null when it is not their turn or not a raise.
export function bid(s, who, n, face) {
  if (!live(s, who) || !raises(s.bid, onTable(s), n, face)) return null;
  s.bid = { n, face, by: who };
  s.turn = after(s, who);
  return s.bid;
}

// Player `who` calls the last bid a lie. Every die is counted: a true bid costs the caller a die, a lie costs
// the bidder one. Returns { caller, bidder, n, face, count, truth, loser }, or null (no bid yet, or not their turn).
export function call(s, who) {
  if (!live(s, who) || !s.bid) return null;
  const { n, face, by } = s.bid;
  const count = s.dice.flat().filter((d) => d === face).length;
  const truth = count >= n, loser = truth ? who : by;
  s.left[loser]--;
  if (!s.left[loser]) s.out.push(loser);
  const alive = s.left.flatMap((k, i) => (k ? [i] : []));
  if (alive.length === 1) s.winner = alive[0];
  s.shown = { caller: who, bidder: by, n, face, count, truth, loser };
  return s.shown;
}

// Deal the next round after a call. The loser opens it if they still have dice, else the next player in turn.
export function nextRound(s, rnd = Math.random) {
  if (s.winner != null || !s.shown) return false;
  const { loser } = s.shown;
  deal(s, s.left[loser] ? loser : after(s, loser), rnd);
  return true;
}

// Best first: the winner, then the others from the last one out to the first.
export const ranking = (s) => [[s.winner], ...[...s.out].reverse().map((i) => [i])];
