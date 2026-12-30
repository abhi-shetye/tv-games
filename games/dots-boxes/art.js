// The Dots and Boxes sheet as a picture, for the TV and the phones. One unit is the gap between two dots,
// with half a unit of margin all round.
import { tokenInfo, initialOf } from '../../kit/pieces.js';

const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, text) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}

// v: { n, h, v, boxes, last: [kind, i] | null }. P: the players, for the owners' colours and initials.
export function sheet(v, P) {
  const n = v.n, u = n + 1;
  const svg = el('svg', { viewBox: `0 0 ${u} ${u}`, 'aria-hidden': 'true' });
  svg.append(el('rect', { width: u, height: u, rx: 0.12, fill: '#fbf7ea' }));
  v.boxes.forEach((owner, i) => {
    if (owner == null) return;
    const x = (i % n) + 0.5, y = Math.floor(i / n) + 0.5;
    svg.append(el('rect', { x: x + 0.06, y: y + 0.06, width: 0.88, height: 0.88, rx: 0.06, fill: tokenInfo(P[owner].token).hex, 'fill-opacity': 0.35 }));
    svg.append(el('text', { x: x + 0.5, y: y + 0.52, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 0.46, 'font-family': '"Alfa Slab One", Georgia, serif', fill: '#1c1a16' }, initialOf(P[owner].name)));
  });
  const line = (kind, i, x1, y1, x2, y2) => {
    const drawn = (kind === 'h' ? v.h : v.v)[i] != null, newest = v.last && v.last[0] === kind && v.last[1] === i;
    svg.append(el('line', drawn
      ? { x1, y1, x2, y2, stroke: newest ? '#a82d17' : '#1c1a16', 'stroke-width': 0.1, 'stroke-linecap': 'round' }
      : { x1, y1, x2, y2, stroke: '#b3a47c', 'stroke-width': 0.03, 'stroke-dasharray': '0.05 0.09' }));
  };
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) line('h', r * n + c, c + 0.5, r + 0.5, c + 1.5, r + 0.5);
  for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) line('v', r * u + c, c + 0.5, r + 0.5, c + 0.5, r + 1.5);
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) svg.append(el('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.09, fill: '#1c1a16' }));
  return svg;
}
