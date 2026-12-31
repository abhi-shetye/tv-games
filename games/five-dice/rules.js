// Five Dice: the old dice game Yacht, with everyone playing each round at the same time on their own dice.
// Up to three rolls, keep what you like between them, then put the dice in one open box of your score sheet.
// Pure rules: no DOM and no timers, so Node can test them (test/more-dice.test.js).

export const ROUNDS = 12; // one round for every box
export const ROLLS = 3;
export const CLOCK_MS = 45000; // time for one round

// The score sheet, top to bottom: [id, name]. This is also the order in which a tie between boxes is settled.
export const BOXES = [
  ['ones', 'Ones'], ['twos', 'Twos'], ['threes', 'Threes'], ['fours', 'Fours'], ['fives', 'Fives'], ['sixes', 'Sixes'],
  ['house', 'Full House'], ['four', 'Four of a Kind'], ['little', 'Little Straight'], ['big', 'Big Straight'], ['choice', 'Choice'], ['five', 'Five of a Kind'],
];
const IDS = BOXES.map(([id]) => id);

const sum = (list) => list.reduce((a, b) => a + b, 0);

// What five dice score in a box. A box whose pattern the dice do not show scores 0.
export function score(box, dice) {
  const counts = [1, 2, 3, 4, 5, 6].map((face) => dice.filter((d) => d === face).length);
  const run = (from) => counts.slice(from - 1, from + 4).every((c) => c === 1);
  const upper = IDS.indexOf(box);
  if (upper >= 0 && upper < 6) return counts[upper] * (upper + 1); // the sum of the dice that show that face
  switch (box) {
    case 'house': return counts.includes(3) && counts.includes(2) ? sum(dice) : 0;
    case 'four': return 4 * (counts.findIndex((c) => c >= 4) + 1); // the sum of the four; findIndex gives -1 without them
    case 'little': return run(1) ? 30 : 0;
    case 'big': return run(2) ? 30 : 0;
    case 'choice': return sum(dice);
    case 'five': return counts.includes(5) ? 50 : 0;
    default: return 0;
  }
}

const newHand = () => ({ dice: [0, 0, 0, 0, 0], keep: [false, false, false, false, false], rolls: 0, done: null });

// sheets[i]: player i's score sheet, box id -> points. hands[i]: their dice this round: what they show (0 before
// the first roll), which are kept, the rolls used, and the box chosen (null until then).
export function newGame(n, rounds = ROUNDS) {
  return { rounds: Math.min(rounds, BOXES.length), round: 1, sheets: Array.from({ length: n }, () => ({})), hands: Array.from({ length: n }, newHand), over: false };
}

// The hand of a player who may still act this round, or null.
const handOf = (s, who) => (!s.over && s.hands[who] && !s.hands[who].done ? s.hands[who] : null);

// Roll the dice that are not kept. Refused after three rolls, and when all five are kept (it would waste a roll).
export function roll(s, who, rnd = Math.random) {
  const hand = handOf(s, who);
  if (!hand || hand.rolls >= ROLLS || (hand.rolls && hand.keep.every(Boolean))) return null;
  hand.dice = hand.dice.map((d, i) => (hand.rolls && hand.keep[i] ? d : 1 + Math.floor(rnd() * 6)));
  hand.rolls++;
  if (hand.rolls === ROLLS) hand.keep.fill(false); // nothing is left to keep them for
  return hand.dice;
}

// Keep the dice in `list` (places 0 to 4) and free the others. Only between rolls.
export function keep(s, who, list) {
  const hand = handOf(s, who);
  if (!hand || !hand.rolls || hand.rolls >= ROLLS || !Array.isArray(list) || list.length > 5) return null;
  if (!list.every((i) => Number.isInteger(i) && i >= 0 && i < 5)) return null;
  hand.keep = hand.keep.map((_, i) => list.includes(i));
  return hand.keep;
}

export const open = (s, who) => IDS.filter((id) => !Object.hasOwn(s.sheets[who], id));

// The open boxes with what the dice would score in each now, best first: [[id, points], ...].
export function options(s, who) {
  return open(s, who).map((id) => [id, score(id, s.hands[who].dice)]).sort((a, b) => b[1] - a[1]);
}

// Put this round's dice in a box. A box is used once. Returns the points, or null.
export function choose(s, who, box) {
  const hand = handOf(s, who);
  if (!hand || !hand.rolls || typeof box !== 'string' || !open(s, who).includes(box)) return null;
  const points = score(box, hand.dice);
  s.sheets[who][box] = points;
  hand.done = box;
  return points;
}

// The clock ran out. Whoever has not chosen gets the open box that scores most for the dice they hold,
// rolled once for them if they never rolled. So a player who is away never holds the game up.
export function finish(s, rnd = Math.random) {
  s.hands.forEach((hand, who) => {
    if (hand.done) return;
    if (!hand.rolls) roll(s, who, rnd);
    choose(s, who, options(s, who)[0][0]);
  });
}

export const allDone = (s) => s.hands.every((hand) => hand.done);
export const total = (s, who) => sum(Object.values(s.sheets[who]));

// On to the next round. After the last one the game is over, and the totals rank it.
export function nextRound(s) {
  if (s.over || !allDone(s)) return false;
  if (s.round >= s.rounds) { s.over = true; return false; }
  s.round++;
  s.hands = s.sheets.map(newHand);
  return true;
}
