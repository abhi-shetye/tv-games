// Rummy on a phone: your hand, already sorted into its melds, and the buttons to draw and to discard.
import { h, patch } from '../../kit/pieces.js';
import { cardName } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const acts = h('div', { class: 'bluff-acts' });
  const tip = h('p', { class: 'fine' });
  const hand = h('div', { class: 'rm-hand', role: 'group', 'aria-label': 'Your cards' });
  ctx.root.append(say, acts, tip, hand);
  let v = null, picked = null;

  function render() {
    const mine = v.turn === v.you, drawing = mine && v.phase === 'draw', dropping = mine && v.phase === 'discard';
    const all = [...v.melds.flat(), ...v.loose];
    if (!dropping || !all.includes(picked) || picked === v.took) picked = null;
    const out = v.outs.includes(picked);
    say.textContent = drawing ? 'Your turn. Take a card from the stock or from the pile.'
      : dropping ? (v.outs.length ? 'You can go out! Discard a card that leaves the rest in melds.' : 'Now tap the card you want to discard.') : v.note;
    patch(acts, JSON.stringify([drawing, dropping, picked, v.top, out]), () => (dropping
      ? [h('button', { class: `btn${out ? ' warn' : ''}`, type: 'button', 'data-f': 'discard', disabled: picked == null, onclick: () => ctx.send({ discard: picked }) },
        picked == null ? 'Pick a card to discard' : out ? 'Discard and go out' : `Discard the ${cardName(picked)}`)]
      : [h('button', { class: 'btn', type: 'button', 'data-f': 'stock', disabled: !drawing, text: 'Draw from the stock', onclick: () => ctx.send({ draw: 'stock' }) }),
        h('button', { class: 'btn', type: 'button', 'data-f': 'pile', disabled: !drawing || v.top == null, onclick: () => ctx.send({ draw: 'pile' }) }, v.top == null ? 'The pile is empty' : `Take the ${cardName(v.top)}`)]));
    acts.classList.toggle('one', dropping);
    tip.textContent = `${v.melds.length ? `Melds: ${v.melds.length}. ` : ''}Loose cards: ${v.loose.length}, worth ${v.points} points. Turn ${Math.min(v.round, 99)}.${v.took != null ? ' The card you took from the pile cannot go straight back.' : ''}`;
    const card = (c) => (dropping ? face(c, { pressed: picked === c, disabled: c === v.took, onclick: () => { picked = picked === c ? null : c; render(); } }) : face(c));
    patch(hand, JSON.stringify([v.melds, v.loose, dropping, picked, v.took]), () => [
      ...v.melds.map((meld) => h('span', { class: 'rm-meld', role: 'group', 'aria-label': 'A meld' }, meld.map(card))),
      v.loose.length ? h('span', { class: 'rm-meld loose', role: 'group', 'aria-label': 'Loose cards' }, v.loose.map(card)) : null,
    ]);
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.melds) || !Array.isArray(msg.loose) || !Array.isArray(msg.outs)) return;
    if (msg.turn === msg.you && v?.turn !== msg.you) ctx.buzz(60);
    v = msg;
    render();
  });

  return { stop() {} };
}
