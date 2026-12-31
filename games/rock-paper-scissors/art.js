// The three hands, drawn in ink on a cream chit: a rock, a sheet of paper and a pair of scissors.
// They are pictures only: the word always stands beside them.
import { h } from '../../kit/pieces.js';

const INK = 'stroke="#1c1a16" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';
const LINE = `fill="none" ${INK}`;
const ART = [
  // a rounded lump with two facets
  `<path d="M-15 7C-17-2-12-10-4-13c7-3 15 0 18 6 3 5 3 12-2 15-4 3-11 2-17 2-5 0-9-1-10-3z" fill="#d9cdaa" ${INK}/><path d="M-6-4l6-4M3 5l6-2" ${LINE}/>`,
  // a sheet with a folded corner and two lines of writing
  `<path d="M-11-16h13l9 9v23h-22z" fill="#fbf7ea" ${INK}/><path d="M2-16v9h9M-6 2h12M-6 9h12" ${LINE}/>`,
  // two finger rings and two blades that cross
  `<circle cx="-8" cy="11" r="5" ${LINE}/><circle cx="8" cy="11" r="5" ${LINE}/><path d="M-5.5 6.5 8-16M5.5 6.5-8-16" ${LINE}/><circle cx="0" cy="-2.7" r="1.2" fill="#f6efdd" stroke="#1c1a16"/>`,
];

// A chit with hand i (0 rock, 1 paper, 2 scissors) drawn on it.
export function chit(i) {
  const el = h('span', { class: 'rps-chit', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="-24 -24 48 48" focusable="false">${ART[i]}</svg>`; // one of the drawings above: never a player's text
  return el;
}
