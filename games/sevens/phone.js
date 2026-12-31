// Sevens on a phone: your hand, a row for each suit as on the TV. On your turn the cards that fit stand out;
// tap one to play it.
import { h, patch } from '../../kit/pieces.js';
import { SUITS, suitOf } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const hand = h('div', { class: 'sv-hand' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, hand, tip);
  let v = null;

  function render() {
    const mine = v.turn === v.you, n = v.hand.length;
    say.textContent = !mine ? v.note : v.can.length ? 'Your turn. Play a card that fits.' : 'You have no card that fits. You pass.';
    tip.textContent = n ? `You hold ${n} ${n === 1 ? 'card' : 'cards'}.` : 'You have played every card.';
    hand.classList.toggle('mine', mine); // on your turn the cards that do not fit are dimmed
    const order = [...v.hand].sort((a, b) => a - b); // by suit, then from the Ace up
    patch(hand, JSON.stringify([order, v.can]), () => SUITS.map((name, suit) => {
      const cards = order.filter((card) => suitOf(card) === suit);
      return cards.length ? h('div', { class: 'sv-suit', role: 'group', 'aria-label': `Your ${name}` },
        cards.map((card) => face(card, { disabled: !v.can.includes(card), onclick: () => ctx.send({ play: card }) }))) : null;
    }));
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand) || !Array.isArray(msg.can)) return;
    if (msg.can.length && !v?.can.length) ctx.buzz(60); // your turn starts, and you have a card to play
    v = msg;
    render();
  });

  return { stop() {} };
}
