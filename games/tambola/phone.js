// Tambola on a phone: your ticket. Tap a number when the TV calls it; claim a prize when your marks earn it.
// The ticket's blank squares are left out here: three rows of five numbers, each big enough for a thumb.
import { h, patch } from '../../kit/pieces.js';
import { PRIZES } from './rules.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Printing your ticket.' });
  const ticket = h('div', { class: 'tb-ticket', role: 'group', 'aria-label': 'Your ticket' });
  const tip = h('p', { class: 'fine' });
  const claims = h('div', { class: 'tb-claims', role: 'group', 'aria-label': 'Prizes' });
  ctx.root.append(say, ticket, tip, claims);
  let v = null, oops = '';

  function render() {
    const last = v.called[v.called.length - 1];
    say.textContent = v.over ? v.note : last == null ? 'The first number is coming. Watch the TV.' : `Number ${last}.`;
    tip.textContent = oops || (v.can.length ? 'You can claim a prize. Be quick!' : `${v.called.length ? `Before it: ${v.called.slice(-6, -1).reverse().join(', ') || 'none'}. ` : ''}Marked ${v.marks.length} of 15. You have ${v.points} ${v.points === 1 ? 'point' : 'points'}.`);
    patch(ticket, JSON.stringify([v.ticket, v.marks, v.over]), () => v.ticket.filter((n) => n !== 0).map((n) => (
      h('button', {
        type: 'button', 'data-f': `n${n}`, 'aria-pressed': String(v.marks.includes(n)), disabled: v.over, text: String(n),
        onclick: () => {
          if (v.marks.includes(n)) return;
          oops = v.called.includes(n) ? '' : `${n} has not been called yet.`;
          if (!oops) ctx.send({ mark: n });
          else render();
        },
      }))));
    patch(claims, JSON.stringify([v.can, v.won]), () => PRIZES.map(([key, name, pts], k) => h('button', {
      class: 'btn', type: 'button', 'data-f': `claim-${key}`, disabled: !v.can.includes(key), onclick: () => ctx.send({ claim: key }),
    }, v.won[k] != null ? `${name}: ${v.won[k]}` : v.can.includes(key) ? `Claim ${name.toLowerCase()} (+${pts})` : `${name} (+${pts})`)));
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.ticket) || !Array.isArray(msg.called) || !Array.isArray(msg.can)) return;
    if (msg.can.length && !v?.can.length) ctx.buzz(80);
    if (msg.called.length !== v?.called.length) oops = '';
    v = msg;
    render();
  });

  return { stop() {} };
}
