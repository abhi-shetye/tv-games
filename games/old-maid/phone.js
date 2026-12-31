// Old Maid on a phone: on your turn the other player's cards, face down, to take one from; under them your own
// hand. Pairs leave your hand by themselves.
import { h, patch, places } from '../../kit/pieces.js';
import { cardName, rankOf } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const theirs = h('div', { class: 'om-take', role: 'group' });
  const hand = h('div', { class: 'bluff-hand', role: 'group', 'aria-label': 'Your cards' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, theirs, hand, tip);
  let v = null;

  function render() {
    const drew = v.drew === null ? '' : ` You took the ${cardName(v.drew)}${v.hand.includes(v.drew) ? '' : ': a pair, and both cards are down'}.`;
    say.textContent = v.lost ? 'You are left with the Queen. You are the Old Maid.'
      : v.place ? `You are out of cards, ${places(v.place - 1)} to finish. You are safe.`
        : v.from ? `Your turn. Take a card from ${v.from.name}.${drew}` : `${v.note}${drew}`;
    theirs.setAttribute('aria-label', v.from ? `${v.from.name}'s cards, face down. Take one.` : 'No cards to take now');
    patch(theirs, JSON.stringify(v.from), () => (v.from ? Array.from({ length: v.from.cards }, (_, k) =>
      h('button', { class: 'card back num', type: 'button', 'data-f': `take${k}`, 'aria-label': `Card ${k + 1} of ${v.from.cards}`, text: String(k + 1), onclick: () => ctx.send({ take: k }) })) : []));
    const order = [...v.hand].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
    patch(hand, JSON.stringify([order, v.drew]), () => order.map((card) => { const el = face(card); if (card === v.drew) el.classList.add('last'); return el; }));
    tip.textContent = `You hold ${v.hand.length} ${v.hand.length === 1 ? 'card' : 'cards'} and have laid down ${v.pairs} ${v.pairs === 1 ? 'pair' : 'pairs'}. One Queen has no partner: do not be the last one holding her.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand)) return;
    if (msg.from && !v?.from) ctx.buzz(60); // your turn starts
    v = msg;
    render();
  });

  return { stop() {} };
}
