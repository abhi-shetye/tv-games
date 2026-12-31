// Pig on a phone: two big buttons on your turn, Roll and Bank. They fire when the finger lands.
import { h, patch } from '../../kit/pieces.js';
import { die } from '../../kit/die.js';

export default function start(ctx) {
  const me = ctx.me.id;
  let v = null;
  const mine = () => v?.turn === me;

  const say = h('p', { class: 'game-say', role: 'status', text: 'Getting the die out.' });
  const dieBox = h('div', {});
  const roll = ctx.pads.press('Roll', () => { if (mine()) ctx.send({ roll: 1 }); });
  const bank = ctx.pads.press('Bank', () => { if (mine() && v.total > 0) ctx.send({ bank: 1 }); });
  const acts = h('div', { class: 'pg-acts', hidden: true }, roll.el, bank.el);
  const wait = h('p', { class: 'fine' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(h('div', { class: 'game-head' }, say, dieBox), acts, wait, tip);

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Number.isInteger(msg.total)) return;
    const was = mine();
    v = msg;
    if (mine() && !was) ctx.buzz(60); // a nudge when your turn starts
    if (was && !mine() && v.face === 1) ctx.buzz(200); // and a longer one for the 1 that ended it
    const shown = mine() && !v.total ? 0 : v.face; // your turn starts with a clean die, not the last player's roll
    say.textContent = !mine() ? v.line : v.total ? `You rolled a ${v.face}. Roll again or bank ${v.total}.` : 'Your turn. Roll the die.';
    patch(dieBox, String(shown), () => die(shown));
    acts.hidden = !mine();
    bank.el.textContent = v.total ? `Bank ${v.total}` : 'Bank';
    bank.el.disabled = !v.total;
    bank.el.setAttribute('aria-disabled', String(!v.total)); // the kit's press button gives no tick under the thumb while this is set
    wait.textContent = mine() ? '' : v.over ? 'The game is over.' : 'Watch the TV.';
    tip.textContent = `You have ${v.score} of ${v.goal}.`;
  });

  return { stop() { roll.destroy(); bank.destroy(); } };
}
