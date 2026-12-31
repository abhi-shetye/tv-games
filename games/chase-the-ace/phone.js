// Chase the Ace on a phone: your one card, and two buttons on your turn: keep it, or swap it with the next player.
import { h, patch } from '../../kit/pieces.js';
import { cardName, rankOf } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const table = h('div', { class: 'hl-card' });
  const acts = h('div', { class: 'bluff-acts' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, table, acts, tip);
  let was = null;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Number.isInteger(v.card) || typeof v.next !== 'string') return;
    say.textContent = v.shown ? (v.lost ? `Your ${cardName(v.card)} is the lowest card: you take a strike.` : `You are safe. ${v.note}`)
      : v.mine ? `Your turn. Keep the ${cardName(v.card)}, or swap it ${v.dealer ? 'for the top card of the deck' : `with ${v.next}`}.`
        : v.note;
    patch(table, String(v.card), () => face(v.card));
    patch(acts, JSON.stringify([v.mine, v.next]), () => [
      h('button', { class: 'btn', type: 'button', 'data-f': 'keep', disabled: !v.mine, onclick: () => ctx.send({ swap: false }) }, v.mine ? 'Keep' : 'Not your turn'),
      h('button', { class: 'btn', type: 'button', 'data-f': 'swap', disabled: !v.mine, onclick: () => ctx.send({ swap: true }) }, `Swap with ${v.next}`),
    ]);
    tip.textContent = `Deal ${v.round} of ${v.rounds}. You have ${v.strikes} ${v.strikes === 1 ? 'strike' : 'strikes'}. The Ace is the lowest card.${rankOf(v.card) === 12 ? ' Your King is safe, and it blocks a swap.' : ''}`;
    if (was && was.round === v.round && was.card !== v.card) ctx.buzz(120); // your card was swapped
    else if (v.mine && !was?.mine) ctx.buzz(60); // your turn starts
    was = v;
  });

  return { stop() {} };
}
