// How a playing card looks, on the TV and in a hand on a phone.
import { h } from './pieces.js';
import { RANKS, rankOf, suitOf, isJoker, cardName } from './rules.js';

// Spade, heart, diamond, club. \uFE0E asks for the plain text shape, not an emoji.
const GLYPHS = ['\u2660\uFE0E', '\u2665\uFE0E', '\u2666\uFE0E', '\u2663\uFE0E'];

// A face-up card. With onclick it is a button; pass pressed (true or false) to make it a toggle, for picking
// cards out of a hand. Hearts and diamonds are red, and every suit has its own shape.
export function face(card, { onclick, pressed, disabled } = {}) {
  const suit = suitOf(card), joker = isJoker(card);
  const cls = `card${joker ? ' joker' : suit === 1 || suit === 2 ? ' red' : ''}`;
  const kids = joker ? [h('span', { class: 'r', text: '\u2605\uFE0E' }), h('span', { class: 's', text: 'Joker' })]
    : [h('span', { class: 'r', text: RANKS[rankOf(card)] }), h('span', { class: 's', 'aria-hidden': 'true', text: GLYPHS[suit] })];
  return onclick
    ? h('button', { class: cls, type: 'button', 'aria-label': cardName(card), 'aria-pressed': pressed == null ? null : String(pressed), disabled, 'data-f': `card${card}`, onclick }, kids)
    : h('span', { class: cls, role: 'img', 'aria-label': cardName(card) }, kids);
}

export const back = () => h('span', { class: 'card back', 'aria-hidden': 'true' });
