// Snakes and Ladders on a phone: one button to roll the die when it is your turn.
import { h, patch } from '../../kit/pieces.js';
import { die } from '../../kit/die.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const dieBox = h('div', {});
  const acts = h('div', { class: 'ludo-acts' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(h('div', { class: 'game-head' }, say, dieBox), acts, tip);
  let nudged = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Number.isInteger(v.at)) return;
    const rolling = v.turn === ctx.me.id && v.need === 'roll' && !v.over;
    if (rolling && nudged !== v.line) { nudged = v.line; ctx.buzz(60); }
    say.textContent = rolling ? 'Your turn. Roll the die.' : v.line;
    patch(dieBox, String(v.roll), () => die(v.roll));
    patch(acts, JSON.stringify([rolling, v.over]), () => (rolling
      ? h('button', { class: 'btn wide ludo-roll', type: 'button', 'data-f': 'roll', text: 'Roll the die', onclick: () => ctx.send({ roll: 1 }) })
      : h('p', { class: 'fine', text: v.over ? 'The game is over.' : 'Watch the board on the TV.' })));
    tip.textContent = `You are on square ${v.at} of ${v.last}.`;
  });

  return { stop() {} };
}
