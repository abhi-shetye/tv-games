// Hearts on a phone: your hand, a row for each suit. On your turn the cards you may play stand out; tap one.
import { h } from '../../kit/pieces.js';
import { phoneHand } from '../../kit/tricktable.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const hand = h('div', { class: 'sv-hand' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, hand, tip);
  let v = null;

  function render() {
    const mine = v.turn === v.you;
    say.textContent = v.phase === 'scored' ? `${v.note} ${v.moon === v.you ? 'That was you: no points.' : v.gain ? `You take ${v.gain} ${v.gain === 1 ? 'point' : 'points'}.` : 'You take no points.'}`
      : mine ? 'Your turn. Play a card.' : v.note;
    phoneHand(hand, v.hand, v.can, mine, (card) => ctx.send({ play: card }));
    tip.textContent = `Hand ${v.deal} of ${v.deals}. Hearts are 1 point each and the Queen of spades is 13. You have taken ${v.taken} in this hand. Your score: ${v.score}. The fewest points wins.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand) || !Array.isArray(msg.can)) return;
    if (msg.can.length && !v?.can.length) ctx.buzz(60); // your turn starts
    v = msg;
    render();
  });

  return { stop() {} };
}
