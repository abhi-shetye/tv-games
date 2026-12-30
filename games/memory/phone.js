// Memory Match on a phone: the cards, numbered as on the TV. Tap two when it is your turn.
import { h, patch } from '../../kit/pieces.js';
import { face } from '../../kit/cards.js';

export default function start(ctx) {
  const mineAt = ctx.players.findIndex((p) => p.id === ctx.me.id);
  const say = h('p', { class: 'game-say', role: 'status', text: 'Laying out the cards.' });
  const table = h('div', { class: 'mm-grid', role: 'group', 'aria-label': 'The cards on the table' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, table, tip);
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.gone)) return;
    const myTurn = v.turn === ctx.me.id, open = new Map(v.open);
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    const canTap = myTurn && open.size < 2;
    say.textContent = canTap ? (open.size ? 'Now turn over a second card.' : 'Your turn. Turn over a card.') : v.note;
    tip.textContent = `You have ${v.score[mineAt]} ${v.score[mineAt] === 1 ? 'pair' : 'pairs'}.`;
    patch(table, JSON.stringify([v.open, v.gone, canTap]), () => v.gone.map((gone, i) => (gone ? h('span', { class: 'card none' })
      : open.has(i) ? face(open.get(i))
        : h('button', { class: 'card back num', type: 'button', 'data-f': `c${i}`, disabled: !canTap, 'aria-label': `Card ${i + 1}, face down`, text: String(i + 1), onclick: () => ctx.send({ at: i }) }))));
  });

  return { stop() {} };
}
