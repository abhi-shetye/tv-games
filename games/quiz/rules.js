// Quiz rules. Pure: no DOM and no timers, so Node can test them (test/games.test.js).
import { shuffle } from '../../kit/rules.js';

export const ROUNDS = 10; // questions in one game
export const ANSWER_MS = 15000; // time to answer one question

// A pack is a list of { q, options: [four different texts], answer: index of the right one }.
export function validQuestion(x) {
  return !!x && typeof x.q === 'string' && x.q.trim() !== ''
    && Array.isArray(x.options) && x.options.length === 4
    && x.options.every((o) => typeof o === 'string' && o.trim() !== '') && new Set(x.options).size === 4
    && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < 4;
}

// n random questions, each with its options shuffled so the right answer does not sit in one place.
export function pickQuestions(pack, n = ROUNDS, rnd = Math.random) {
  return shuffle((Array.isArray(pack) ? pack : []).filter(validQuestion), rnd).slice(0, n).map((x) => {
    const order = shuffle([0, 1, 2, 3], rnd);
    return { q: x.q, options: order.map((i) => x.options[i]), answer: order.indexOf(x.answer) };
  });
}

// A right answer scores 500 points, plus up to 500 more for speed.
export function score(right, msLeft, msTotal = ANSWER_MS) {
  if (!right) return 0;
  return 500 + Math.round(500 * Math.min(1, Math.max(0, msLeft / msTotal)));
}
