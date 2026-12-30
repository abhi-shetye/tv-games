// What the chess board on the TV and the one on a phone share: the look of a piece, its name, and the clock's text.
import { h } from '../../kit/pieces.js';

export const KIND = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// ponytail: the pieces are the chess signs of the device's own symbol font (the solid ones, in cream or in ink).
// Draw them as SVG if a TV turns up that has no such font.
const SIGN = { p: '\u265F', n: '\u265E', b: '\u265D', r: '\u265C', q: '\u265B', k: '\u265A' };

// code: 'wn' is a white knight. \uFE0E asks for the plain sign, not the emoji picture.
export const glyph = (code) => h('span', { class: `cp ${code[0]}`, 'aria-hidden': 'true', text: `${SIGN[code[1]]}\uFE0E` });

export function mmss(ms) {
  const t = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
