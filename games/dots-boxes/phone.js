// Dots and Boxes on a phone: the sheet. Every line that is still free is a button; tap between two dots to draw it.
import { h } from '../../kit/pieces.js';
import { sheet } from './art.js';

const box = (r, c) => `${'ABCDE'[c]}${r + 1}`; // boxes are named like squares on a map: column letter, row number

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the sheet.' });
  const paper = h('div', { class: 'db', role: 'group', 'aria-label': 'The sheet of dots' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, paper, tip);
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.boxes)) return;
    const myTurn = v.turn === v.you, n = v.n, u = n + 1;
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    say.textContent = myTurn ? 'Your turn. Tap between two dots to draw a line.' : v.note;
    tip.textContent = `You have ${v.score[v.you]} ${v.score[v.you] === 1 ? 'box' : 'boxes'}. ${v.boxes.filter((o) => o == null).length} are still open.`;
    const focus = paper.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    const edge = (kind, i, x, y, label) => h('button', {
      class: `db-edge ${kind}`, type: 'button', 'data-f': `${kind}${i}`, 'aria-label': label, style: `left:${(x / u) * 100}%;top:${(y / u) * 100}%`,
      onclick: () => ctx.send({ k: kind, i }),
    }, h('i', {}));
    const edges = [];
    if (myTurn) {
      for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) if (v.h[r * n + c] == null) edges.push(edge('h', r * n + c, c + 1, r + 0.5, r < n ? `Line above box ${box(r, c)}` : `Line below box ${box(r - 1, c)}`));
      for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) if (v.v[r * u + c] == null) edges.push(edge('v', r * u + c, c + 0.5, r + 1, c < n ? `Line left of box ${box(r, c)}` : `Line right of box ${box(r, c - 1)}`));
    }
    paper.style.setProperty('--u', u);
    paper.replaceChildren(sheet(v, P), ...edges);
    if (focus) paper.querySelector(`[data-f="${focus}"]`)?.focus();
  });

  return { stop() {} };
}
