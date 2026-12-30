// What the board games share. On the TV: the board, and beside it the line that says what is happening,
// the players and a hint. On both screens: a board of squares.
import { h, patch } from './pieces.js';

// Fills ctx.root. Returns the parts a game writes to: say (the status line), list (an <ol class="roster">)
// and side (free room between the two, for a die or a clock).
export function tvTable(ctx, cls, board, hint) {
  const say = h('p', { class: 'status', role: 'status' });
  const side = h('div', { class: 'bg-side' });
  const list = h('ol', { class: 'roster' });
  ctx.root.append(h('div', { class: `bg ${cls}` },
    h('div', { class: 'bg-board' }, board),
    h('section', {}, say, side, list, hint && h('p', { class: 'fine', text: hint }))));
  return { say, side, list };
}

// A board of rows x cols squares. paint(square) draws it again: square(r, c) returns { cls, label, kids, tap }.
// A square with tap is a button, so a phone's board is its controller. On the TV pass tv = true: the board is
// then one picture for screen readers, and the status line beside it carries the news.
export function grid(rows, cols, label, { cls = '', tv = false } = {}) {
  const el = h('div', { class: `gb ${cls}`.trim(), role: tv ? 'img' : 'group', 'aria-label': label, style: `--cols:${cols};--rows:${rows}` });
  let n = 0;
  function paint(square) {
    patch(el, String(++n), () => Array.from({ length: rows * cols }, (_, i) => {
      const r = Math.floor(i / cols), c = i % cols;
      const s = square(r, c) || {};
      const props = { class: s.cls || null, 'aria-label': s.label };
      return s.tap ? h('button', { ...props, type: 'button', 'data-f': `sq${r}-${c}`, onclick: s.tap }, s.kids) // data-f keeps the focus across a repaint
        : h('span', { ...props, role: s.label && !tv ? 'img' : null }, s.kids);
    }));
  }
  return { el, paint };
}

// "b4" for row 5, column 1 of an 8 x 8 board, counted from the bottom left as on a chess board.
export const square = (r, c, rows = 8) => `${'abcdefghij'[c]}${rows - r}`;
