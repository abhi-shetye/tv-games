// Four in a Row on a phone: the rack as seven column buttons. Tap a column to drop your piece into it.
import { h, token, patch } from '../../kit/pieces.js';
import { COLS, ROWS } from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the rack.' });
  const rack = h('div', { class: 'fr-cols', role: 'group', 'aria-label': 'The rack: seven columns' });
  ctx.root.append(say, rack);
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.cells)) return;
    const myTurn = v.turn === v.you;
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    say.textContent = myTurn ? 'Your turn. Tap a column to drop your piece.' : v.note;
    patch(rack, JSON.stringify([v.cells, myTurn, v.line, v.last]), () => Array.from({ length: COLS }, (_, c) => {
      const column = Array.from({ length: ROWS }, (_, r) => r * COLS + c);
      const filled = column.filter((i) => v.cells[i] != null).length;
      return h('button', {
        class: 'fr-col', type: 'button', 'data-f': `col${c}`, disabled: !myTurn || filled === ROWS,
        'aria-label': `Column ${c + 1}, ${filled} of ${ROWS} filled`, onclick: () => ctx.send({ col: c }),
      }, column.map((i) => h('span', { class: v.line?.includes(i) || (!v.line && i === v.last) ? 'last' : null },
        v.cells[i] == null ? null : token(P[v.cells[i]].token, P[v.cells[i]].name))));
    }));
  });

  return { stop() {} };
}
