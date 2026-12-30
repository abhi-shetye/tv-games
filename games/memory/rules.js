// Memory Match: turn over two cards. A pair is yours and you go again; otherwise they turn back.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).
import { shuffle } from '../../kit/rules.js';

// The faces are playing cards. No two pairs look alike: a rank comes back only in the other colour.
const face = (k) => { const rank = k % 13, suit = rank % 4; return rank + 13 * (k < 13 ? suit : [1, 3, 0, 2][suit]); };

export function newGame(players, pairs, rnd = Math.random) {
  const faces = Array.from({ length: pairs }, (_, k) => face(k));
  return {
    cards: shuffle([...faces, ...faces], rnd), // the face under each place on the table
    owner: Array(pairs * 2).fill(null), // who took the card, or null while it lies there
    open: [], // the places that are face up this turn
    turn: 0, score: Array(players).fill(0), over: false,
  };
}

// Player `who` turns over the card at place i. Returns null when that is not allowed,
// else { second: false } for the first card, or { second: true, match } for the second.
export function flip(s, who, i) {
  if (s.over || who !== s.turn || s.open.length >= 2 || !Number.isInteger(i) || i < 0 || i >= s.cards.length) return null;
  if (s.owner[i] != null || s.open.includes(i)) return null;
  s.open.push(i);
  if (s.open.length < 2) return { second: false };
  const [a, b] = s.open;
  if (s.cards[a] !== s.cards[b]) return { second: true, match: false };
  s.owner[a] = s.owner[b] = who;
  s.score[who]++;
  s.open = [];
  s.over = s.owner.every((o) => o != null);
  return { second: true, match: true };
}

// Two cards that do not match have been looked at: turn them back and pass the turn.
export function turnBack(s) {
  if (s.open.length < 2) return;
  s.open = [];
  s.turn = (s.turn + 1) % s.score.length;
}

export const pass = (s) => { s.open = []; s.turn = (s.turn + 1) % s.score.length; };
