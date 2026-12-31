// Mendikot on a phone: your hand, a row for each suit, and under it what your pair and the other pair have taken.
// On your turn the cards you may play stand out; tap one.
import { h } from '../../kit/pieces.js';
import { SUITS } from '../../kit/rules.js';
import { phoneHand } from '../../kit/tricktable.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const hand = h('div', { class: 'sv-hand' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, hand, tip);
  let v = null;

  function render() {
    const mine = v.turn === v.you;
    say.textContent = v.phase === 'scored' ? `${v.note} ${v.won ? 'That is your pair.' : 'That is the other pair.'}` : mine ? 'Your turn. Play a card.' : v.note;
    phoneHand(hand, v.hand, v.can, mine, (card) => ctx.send({ play: card }));
    tip.textContent = `You play with ${v.partner}. ${v.trump === null ? 'No trump yet: the first card that cannot follow suit sets it' : `${SUITS[v.trump][0].toUpperCase()}${SUITS[v.trump].slice(1)} are trump`}. `
      + `Tens: your pair ${v.tens[0]}, the other pair ${v.tens[1]}. Tricks: ${v.tricks[0]} and ${v.tricks[1]}. Deals won: ${v.wins[0]} and ${v.wins[1]}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand) || !Array.isArray(msg.can) || !Array.isArray(msg.tens)) return;
    if (msg.can.length && !v?.can.length) ctx.buzz(60); // your turn starts
    v = msg;
    render();
  });

  return { stop() {} };
}
