// How a Last Card card looks, on the TV and in a hand: a rim in the colour of its suit, the suit's shape, and
// the number or word. The shape tells the suit; the colour only helps.
import { h } from '../../kit/pieces.js';
import { CARDS, SUITS, SKIP, FLIP, PLUS, WILD, nameOf } from './rules.js';

export const SHAPE = ['\u25CF', '\u25A0', '\u25B2', '\u25C6']; // circle, square, triangle, diamond
const WORD = { [SKIP]: 'Skip', [FLIP]: 'Flip', [PLUS]: '+2', [WILD]: 'Wild' };

// suit: for a Wild on the pile, the suit its player named.
export function face(id, { onclick, disabled, suit } = {}) {
  const c = CARDS[id], wild = c.rank === WILD, shown = wild ? suit : c.suit;
  const kids = [
    h('span', { class: `r${c.rank > 9 && c.rank !== PLUS ? ' word' : ''}`, text: WORD[c.rank] ?? String(c.rank) }),
    h('span', { class: `s${shown == null ? ' all' : ''}`, 'aria-hidden': 'true', text: shown == null ? SHAPE.join('') : SHAPE[shown] }),
  ];
  const cls = `card lc${shown == null ? '' : ` s${shown}`}`, label = wild && suit != null ? `Wild, named ${SUITS[suit]}` : nameOf(id);
  return onclick ? h('button', { class: cls, type: 'button', 'aria-label': label, disabled, 'data-f': `card${id}`, onclick }, kids)
    : h('span', { class: cls, role: 'img', 'aria-label': label }, kids);
}
