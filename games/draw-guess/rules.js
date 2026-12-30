// Draw & Guess rules. Pure: no DOM and no timers, so Node can test them (test/games.test.js).

export const PICK_MS = 12000; // time to pick one of three words
export const DRAW_MS = 75000; // time to draw and guess
export const DRAWER_POINTS = 100; // the drawer scores this for every player who gets the word
export const MAX_BATCH = 400; // most values in one message of pen points
export const MAX_INK = 40000; // most values in one drawing

export const roundsFor = (players) => (players <= 4 ? 2 : 1); // a small group draws twice each

// What is left of a guess when case, accents, spaces and punctuation are gone: "Ice-Cream!" -> "icecream".
export const squash = (text) => String(text ?? '').slice(0, 40).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// A guess as it is shown on the TV: one line, no control characters, 40 characters at most.
export const tidy = (text) => String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);

function distance(a, b) { // how many single-letter edits turn a into b
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

// 'right', 'close' (one letter off, for words of five letters or more) or 'wrong'. A plural "s" either way is right.
export function judge(guess, word) {
  const a = squash(guess), b = squash(word);
  if (!a || !b) return 'wrong';
  if (a === b || a === `${b}s` || `${a}s` === b) return 'right';
  return b.length >= 5 && distance(a, b) <= 1 ? 'close' : 'wrong';
}

// A fast guess scores up to 500, a guess in the last second 200.
export const guessPoints = (msLeft, msTotal = DRAW_MS) => 200 + Math.round(300 * Math.min(1, Math.max(0, msLeft / msTotal)));

// The blanks shown to the guessers: "ice cream" -> "___ _____".
export const hint = (word) => String(word).replace(/[a-z0-9]/gi, '_');

// Add one message of pen points to the strokes. batch = { n: 1 to start a new stroke, s: [x, y, x, y, ...] }.
// Every value is checked and kept between 0 and 1. Returns { stroke, from }, or null when the batch is refused.
export function addInk(strokes, batch) {
  const s = batch?.s;
  if (!Array.isArray(s) || s.length < 2 || s.length > MAX_BATCH || s.length % 2 !== 0 || !s.every(Number.isFinite)) return null;
  if (batch.n || !strokes.length) strokes.push([]);
  const stroke = strokes[strokes.length - 1];
  const from = stroke.length;
  for (const v of s) stroke.push(Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000);
  return { stroke, from };
}
