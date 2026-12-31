// Higher or Lower: the rules. No DOM here, so Node can test them.
// One card is face up. Everyone guesses at once whether the next card is higher or lower; the Ace is highest and
// the Two lowest. A right guess pays 12 points shared over the ranks that make it right, so a long shot pays
// more: higher than a King is the Ace alone and pays 12, lower than a King is eleven ranks and pays 1. A card of
// the same rank pays nobody.
import { shuffle, deck } from '../../kit/rules.js';
import { power } from '../../kit/tricks.js';

export const ROUNDS = 12;
export const GUESSES = ['higher', 'lower'];
export const cardsFor = (rounds = ROUNDS, rnd = Math.random) => shuffle(deck(), rnd).slice(0, rounds + 1);
const ranksFor = (card, guess) => (guess === 'higher' ? 12 - power(card) : power(card)); // the ranks that make the guess right
// What a right guess pays. 0: the guess cannot be right (nothing is higher than an Ace).
export const pays = (card, guess) => (ranksFor(card, guess) ? Math.round(12 / ranksFor(card, guess)) : 0);
// What the next card is to the one before it: 'higher', 'lower' or 'same'.
export const turnOf = (shown, next) => (power(next) > power(shown) ? 'higher' : power(next) < power(shown) ? 'lower' : 'same');
// What a guess wins when the next card is turned.
export const gain = (shown, next, guess) => (GUESSES.includes(guess) && turnOf(shown, next) === guess ? pays(shown, guess) : 0);
