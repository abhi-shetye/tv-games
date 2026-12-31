// The Mills board for the TV and the phones. The sheet with its three squares is a picture; over it lies a board
// of 7 by 7 squares (kit/board.js) of which 24 are the points, so on a phone a point can be a button.
import { h, token } from '../../kit/pieces.js';
import { grid } from '../../kit/board.js';
import { POINTS } from './rules.js';

const NS = 'http://www.w3.org/2000/svg';
const AT = new Map(POINTS.map(([c, r], i) => [r * 7 + c, i])); // a square of the lattice -> its point

function el(tag, attrs) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

// One unit is a square of the lattice. mill: the lines of three that were just made, or null.
function sheet(mill) {
  const svg = el('svg', { viewBox: '0 0 7 7', 'aria-hidden': 'true' });
  svg.append(el('rect', { width: 7, height: 7, rx: 0.08, fill: '#fbf7ea' }));
  svg.append(el('path', { d: 'M.5 .5h6v6h-6zM1.5 1.5h4v4h-4zM2.5 2.5h2v2h-2zM3.5 .5v2M3.5 4.5v2M.5 3.5h2M4.5 3.5h2', fill: 'none', stroke: '#1c1a16', 'stroke-width': 0.05 }));
  for (const [a, , b] of mill ?? []) {
    svg.append(el('line', { x1: POINTS[a][0] + 0.5, y1: POINTS[a][1] + 0.5, x2: POINTS[b][0] + 0.5, y2: POINTS[b][1] + 0.5, stroke: '#a82d17', 'stroke-width': 0.2, 'stroke-linecap': 'round' }));
  }
  for (const [c, r] of POINTS) svg.append(el('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.07, fill: '#1c1a16' }));
  return svg;
}

// paint(v, P, more). v: { cells, last, mill }; P: the players. more(i) gives what a phone adds to point i:
// { cls, label, tap }.
export function board(label, tv) {
  const points = grid(7, 7, label, { tv });
  const root = h('div', { class: 'mil-sheet' }, sheet(null), points.el);
  function paint(v, P, more = () => ({})) {
    const made = new Set((v.mill ?? []).flat());
    root.firstChild.replaceWith(sheet(v.mill));
    points.paint((r, c) => {
      const i = AT.get(r * 7 + c);
      if (i == null) return null;
      const who = v.cells[i], m = more(i);
      return { ...m, cls: [m.cls, made.has(i) ? 'mill' : v.last.includes(i) ? 'last' : ''].filter(Boolean).join(' ') || null, kids: who == null ? null : token(P[who].token, P[who].name) };
    });
  }
  return { el: root, paint };
}
