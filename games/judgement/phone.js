// Judgement on a phone: your hand, a row for each suit. When it is your turn to bid, a button for each bid you
// may make; then, on your turn, the cards you may play stand out. Tap one to play it.
import { h, patch } from '../../kit/pieces.js';
import { SUITS } from '../../kit/rules.js';
import { phoneHand } from '../../kit/tricktable.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const bids = h('div', { class: 'tk-calls', role: 'group', 'aria-label': 'Your bid: how many tricks you will take' });
  const hand = h('div', { class: 'sv-hand' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, bids, hand, tip);
  let v = null;

  function render() {
    const mine = v.turn === v.you;
    const barred = v.bidding ? Array.from({ length: v.size + 1 }, (_, n) => n).find((n) => !v.bids.includes(n)) : undefined;
    say.textContent = v.bidding ? `Your turn to bid. How many tricks will you take?${barred === undefined ? '' : ` You bid last, so ${barred} is barred.`}`
      : v.phase === 'scored' ? `${v.note} You bid ${v.bid} and took ${v.won}: ${v.gain ? `${v.gain} points` : 'nothing'}.`
        : mine ? 'Your turn. Play a card.' : v.note;
    patch(bids, JSON.stringify([v.bidding, v.size, v.bids]), () => (v.bidding ? Array.from({ length: v.size + 1 }, (_, n) =>
      h('button', { class: 'btn', type: 'button', 'data-f': `bid${n}`, text: String(n), disabled: !v.bids.includes(n), onclick: () => ctx.send({ bid: n }) })) : []));
    phoneHand(hand, v.hand, v.can, mine, (card) => ctx.send({ play: card }));
    tip.textContent = `Deal ${v.deal} of ${v.deals}. ${v.trump === null ? 'No trump in this deal' : `${SUITS[v.trump][0].toUpperCase()}${SUITS[v.trump].slice(1)} are trump`}.${v.bid === null ? '' : ` You bid ${v.bid} and have ${v.won}.`} Your score: ${v.score}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand) || !Array.isArray(msg.can) || !Array.isArray(msg.bids)) return;
    if ((msg.can.length && !v?.can.length) || (msg.bidding && !v?.bidding)) ctx.buzz(60); // your turn to play or to bid starts
    v = msg;
    render();
  });

  return { stop() {} };
}
