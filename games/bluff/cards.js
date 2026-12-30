// How a playing card looks, on the TV and in a hand on a phone.
import { h } from '../../kit/pieces.js';
import { RANKS, rankOf, suitOf, cardName } from './rules.js';

// Spade, heart, diamond, club. \uFE0E asks for the plain text shape, not an emoji.
const GLYPHS = ['\u2660\uFE0E', '\u2665\uFE0E', '\u2666\uFE0E', '\u2663\uFE0E'];

// A face-up card. With onclick it is a toggle button, for picking cards out of a hand.
export function face(card, { onclick, pressed = false } = {}) {
  const suit = suitOf(card);
  const cls = `card${suit === 1 || suit === 2 ? ' red' : ''}`;
  const kids = [h('span', { class: 'r', text: RANKS[rankOf(card)] }), h('span', { class: 's', 'aria-hidden': 'true', text: GLYPHS[suit] })];
  return onclick
    ? h('button', { class: cls, type: 'button', 'aria-label': cardName(card), 'aria-pressed': String(pressed), 'data-f': `card${card}`, onclick }, kids)
    : h('span', { class: cls, role: 'img', 'aria-label': cardName(card) }, kids);
}

export const back = () => h('span', { class: 'card back', 'aria-hidden': 'true' });
