// A die face, for the TV and the phones. It is decoration: the line of text beside it says the roll.
import { h } from '../../kit/pieces.js';

// Which of the nine places (left to right, top to bottom) carry a pip for each roll.
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

export function die(roll) {
  return h('div', { class: `die${roll ? '' : ' blank'}`, 'aria-hidden': 'true' },
    Array.from({ length: 9 }, (_, i) => h('span', { class: roll && PIPS[roll].includes(i) ? 'on' : null })));
}
