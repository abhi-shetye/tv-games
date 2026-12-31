// Call Break on a phone: your hand, a row for each suit. First the buttons for your call; then, on your turn,
// the cards you may play stand out. Tap one to play it.
import { h, patch } from '../../kit/pieces.js';
import { phoneHand } from '../../kit/tricktable.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const calls = h('div', { class: 'tk-calls', role: 'group', 'aria-label': 'Your call: how many tricks you will take' });
  const hand = h('div', { class: 'sv-hand' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, calls, hand, tip);
  let v = null;

  function render() {
    const mine = v.turn === v.you, calling = v.phase === 'call' && v.call === null;
    say.textContent = calling ? 'How many tricks will you take? Make your call.'
      : v.phase === 'call' ? `You called ${v.call}. Waiting for the other calls.`
        : v.phase === 'scored' ? `${v.note} You called ${v.call} and took ${v.won}: ${v.gain > 0 ? `${v.gain} points` : `you lose ${-v.gain}`}.`
          : mine ? 'Your turn. Play a card.' : v.note;
    patch(calls, JSON.stringify([calling, v.max]), () => (calling ? Array.from({ length: v.max }, (_, k) =>
      h('button', { class: 'btn', type: 'button', 'data-f': `call${k + 1}`, text: String(k + 1), onclick: () => ctx.send({ call: k + 1 }) })) : []));
    phoneHand(hand, v.hand, v.can, mine, (card) => ctx.send({ play: card }));
    tip.textContent = `Deal ${v.deal} of ${v.deals}. Spades are trump.${v.call === null ? '' : ` You called ${v.call} and have ${v.won}.`} Your score: ${v.score}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand) || !Array.isArray(msg.can)) return;
    if ((msg.can.length && !v?.can.length) || (msg.phase === 'call' && v?.phase !== 'call')) ctx.buzz(60); // your turn starts, or a new deal waits for your call
    v = msg;
    render();
  });

  return { stop() {} };
}
