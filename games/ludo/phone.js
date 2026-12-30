// Ludo on a phone: roll the die, and pick a piece when more than one can move.
import { h, patch } from '../../kit/pieces.js';
import { HOME } from './rules.js';
import { die } from '../../kit/die.js';

const where = (step) => (step < 0 ? 'In the yard' : step === HOME ? 'Home' : step > 50 ? `In the home column, ${HOME - step} to go` : `${HOME - step} steps from home`);

function label(m, roll) {
  const what = m.from < 0 ? 'leave the yard' : m.to === HOME ? 'go home' : `move ${roll}`;
  const hit = m.hits ? ` and send ${m.hits === 1 ? 'a rival' : `${m.hits} rivals`} back` : '';
  return `Piece ${m.k + 1}: ${what}${hit}`;
}

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const dieBox = h('div', {});
  const acts = h('div', { class: 'ludo-acts' });
  const mine = h('ol', { class: 'ludo-mine' });
  ctx.root.append(h('div', { class: 'game-head' }, say, dieBox), acts, h('h2', { class: 'tag rule', text: 'Your pieces' }), mine);
  let nudged = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.pieces)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const myTurn = v.turn === ctx.me.id && !v.over;
    const rolling = myTurn && v.need === 'roll', picking = myTurn && v.need === 'move';
    if (rolling && nudged !== v.line) { nudged = v.line; ctx.buzz(60); } // a nudge when it is your turn to roll

    say.textContent = rolling ? 'Your turn. Roll the die.' : picking ? `You rolled a ${v.roll}. Pick a piece to move.` : v.line;
    patch(dieBox, String(v.roll), () => die(v.roll));
    patch(acts, JSON.stringify([rolling, picking, v.moves, v.over]), () => (
      rolling ? h('button', { class: 'btn wide ludo-roll', type: 'button', 'data-f': 'roll', text: 'Roll the die', onclick: () => ctx.send({ roll: 1 }) })
        : picking ? v.moves.map((m) => h('button', { class: 'btn wide', type: 'button', 'data-f': `m${m.k}`, text: label(m, v.roll), onclick: () => ctx.send({ move: m.k }) }))
          : h('p', { class: 'fine', text: v.over ? 'The game is over.' : 'Watch the board on the TV.' })));
    patch(mine, JSON.stringify(v.pieces), () => v.pieces.map((step) => h('li', { text: where(step) })));
  });

  return { stop() {} };
}
