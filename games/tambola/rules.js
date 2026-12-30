// Tambola: the TV calls numbers from 1 to 90. Mark them on your ticket and claim a prize before anyone else.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).
import { shuffle } from '../../kit/rules.js';

// [key, name, points]. Each prize is won once, by the first player to claim it rightly. The full house ends the game.
export const PRIZES = [['five', 'Early five', 1], ['top', 'Top line', 2], ['mid', 'Middle line', 2], ['bot', 'Bottom line', 2], ['house', 'Full house', 5]];
const LINES = { top: 0, mid: 1, bot: 2 };

// A ticket: 3 rows of 9 squares, 27 in all, 0 for a blank. Each row holds 5 numbers; column 1 holds 1 to 9,
// column 2 holds 10 to 19, and so on up to 80 to 90; no column is empty, and a column reads low to high.
export function ticket(rnd = Math.random) {
  const cols = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let rows;
  do rows = [0, 1, 2].map(() => shuffle(cols, rnd).slice(0, 5));
  while (!cols.every((c) => rows.some((row) => row.includes(c))));
  const cells = Array(27).fill(0);
  for (const c of cols) {
    const lo = c === 0 ? 1 : c * 10, hi = c === 8 ? 90 : c * 10 + 9;
    const at = [0, 1, 2].filter((r) => rows[r].includes(c));
    shuffle(Array.from({ length: hi - lo + 1 }, (_, k) => lo + k), rnd).slice(0, at.length).sort((a, b) => a - b)
      .forEach((n, k) => { cells[at[k] * 9 + c] = n; });
  }
  return cells;
}

export function newGame(players, rnd = Math.random) {
  return {
    tickets: Array.from({ length: players }, () => ticket(rnd)), marks: Array.from({ length: players }, () => []),
    bag: shuffle(Array.from({ length: 90 }, (_, k) => k + 1), rnd), called: [], won: {}, over: false,
  };
}

// The caller draws the next number. Returns it, or null when the bag is empty.
export function call(s) {
  if (s.over || !s.bag.length) return null;
  const n = s.bag.pop();
  s.called.push(n);
  return n;
}

// A player marks a number: it must be on their ticket and it must have been called.
export function mark(s, who, n) {
  if (s.over || !s.tickets[who]?.includes(n) || n === 0 || !s.called.includes(n) || s.marks[who].includes(n)) return false;
  s.marks[who].push(n);
  return true;
}

// Do this player's marks earn the prize?
export function earns(s, who, prize) {
  const t = s.tickets[who], marks = s.marks[who];
  if (!t) return false;
  if (prize === 'five') return marks.length >= 5;
  if (prize === 'house') return marks.length === 15;
  if (!(prize in LINES)) return false;
  return t.slice(LINES[prize] * 9, LINES[prize] * 9 + 9).every((n) => n === 0 || marks.includes(n));
}

// The prizes a player could claim now.
export const open = (s, who) => (s.over ? [] : PRIZES.map(([key]) => key).filter((key) => s.won[key] == null && earns(s, who, key)));

export function claim(s, who, prize) {
  if (!open(s, who).includes(prize)) return false;
  s.won[prize] = who;
  if (prize === 'house') s.over = true;
  return true;
}

export const scores = (s) => s.tickets.map((_, who) => PRIZES.reduce((sum, [key, , pts]) => sum + (s.won[key] === who ? pts : 0), 0));
