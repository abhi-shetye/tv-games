// Word Scramble rules. Pure: no DOM and no timers. The time is passed in, in milliseconds, so Node can test
// them (test/more-party.test.js).
import { shuffle } from '../../kit/rules.js';

// Times are in ms. lead: the pause before the first word. ms: the time for one word. hint: when the first
// letter is given. show: how long the word stays up afterwards.
export const TUNE = { words: 8, lead: 3000, ms: 25000, hint: 12000, show: 3000 };
export const QUICK_TUNE = { words: 2, lead: 500, ms: 5000, hint: 2500, show: 1200 };

// A word of the list: 5 to 8 letters, lower case, a to z only.
export const validWord = (w) => typeof w === 'string' && /^[a-z]{5,8}$/.test(w);

// The letters of a word in ABC order. Two words that can be spelled with the same letters share it.
export const lettersOf = (w) => [...w].sort().join('');

// n different words for one game.
export const pickWords = (list, n, rnd = Math.random) => shuffle([...new Set((Array.isArray(list) ? list : []).filter(validWord))], rnd).slice(0, n);

// The word with its letters mixed up. It never spells the word itself.
export function scramble(word, rnd = Math.random) {
  for (let k = 0; k < 20; k++) {
    const mixed = shuffle([...word], rnd).join('');
    if (mixed !== word) return mixed;
  }
  return word.slice(1) + word[0]; // twenty shuffles all gave the word back: turn it by one letter
}

// A guess is right when it is the word. Case and spaces round it do not matter; another word made of the same
// letters is wrong.
export const judge = (guess, word) => typeof guess === 'string' && guess.length <= 40 && guess.trim().toLowerCase() === word;

// phase: 'ready' (before the first word), 'ask', 'show' (the word is up) or 'over'. n: the word's number from 0.
// at: when the phase ends by itself. from: when the word came up. got: who has it, in the order they got it.
// wrong: who guessed wrong last. hinted: the first letter has been given.
export function newGame(ids, list, now, rnd = Math.random, tune = TUNE) {
  const words = pickWords(list, tune.words, rnd);
  return {
    ids: [...ids], tune, words, mixed: words.map((w) => scramble(w, rnd)), n: -1, phase: 'ready', at: now + tune.lead, from: 0,
    totals: new Map(ids.map((id) => [id, 0])), got: [], wrong: new Set(), hinted: false,
  };
}

// Move the game on to the time `now`. present: the ids of the players who are not away; a word never waits for
// anyone else. Returns what just happened: 'ask' (a new word), 'hint', 'show', 'over' or null.
export function tick(s, now, present = s.ids) {
  if (s.phase === 'over') return null;
  if (s.phase === 'ask') {
    if (now >= s.at || (s.got.length && present.every((id) => s.got.includes(id)))) {
      s.phase = 'show';
      s.at = now + s.tune.show;
      return 'show';
    }
    if (!s.hinted && now - s.from >= s.tune.hint) { s.hinted = true; return 'hint'; }
    return null;
  }
  if (now < s.at) return null;
  if (s.n + 1 >= s.words.length) { s.phase = 'over'; return 'over'; }
  s.n++;
  s.phase = 'ask';
  s.got = [];
  s.wrong = new Set();
  s.hinted = false;
  s.from = now;
  s.at = now + s.tune.ms;
  return 'ask';
}

// A player's guess. Returns 'right', 'wrong', or null when it does not count (no word is up, the player has
// it already, or it is not a text).
export function guess(s, id, text) {
  if (s.phase !== 'ask' || !s.totals.has(id) || s.got.includes(id) || typeof text !== 'string' || !text.trim()) return null;
  if (!judge(text, s.words[s.n])) { s.wrong.add(id); return 'wrong'; }
  // The first of n players to get it scores n, the next n - 1, and so on. The sum is written here and not left to
  // addPoints: that would also pay the players who never got the word.
  s.totals.set(id, s.totals.get(id) + s.ids.length - s.got.length);
  s.got.push(id);
  s.wrong.delete(id);
  return 'right';
}
