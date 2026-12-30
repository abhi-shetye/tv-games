// Last Card on a phone: your hand. The cards you may play are lit; tap one. Or draw a card.
import { h, patch } from '../../kit/pieces.js';
import { face, SHAPE } from './art.js';
import { CARDS, SUITS, WILD } from './rules.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const acts = h('div', { class: 'board-acts' });
  const tip = h('p', { class: 'fine' });
  const hand = h('div', { class: 'bluff-hand lc-hand', role: 'group', 'aria-label': 'Your cards' });
  ctx.root.append(say, acts, tip, hand);
  let v = null, naming = null; // naming: the Wild you tapped, while you pick its suit

  function render() {
    const mine = v.turn === v.you;
    if (!v.can.includes(naming)) naming = null;
    say.textContent = !mine ? v.note : naming != null ? 'Which suit does your Wild name?'
      : v.drew != null ? 'You drew a card you can play. Play it, or keep it.' : v.can.length ? 'Your turn. Play a lit card, or draw.' : 'Your turn. You have no card to play: draw one.';
    patch(acts, JSON.stringify([mine, naming, v.drew, v.suit, v.top]), () => (naming != null
      ? [h('div', { class: 'lc-suits' }, SUITS.map((name, suit) => h('button', { class: 'btn quiet', type: 'button', 'data-f': `suit${suit}`, onclick: () => ctx.send({ play: naming, suit }) }, `${SHAPE[suit]} ${name}`))),
        h('button', { class: 'btn quiet', type: 'button', 'data-f': 'back', text: 'Pick another card', onclick: () => { naming = null; render(); } })]
      : [h('div', { class: 'lc-top' }, face(v.top, { suit: v.suit }), h('p', {}, 'On the pile. Match ', h('b', { text: `${SHAPE[v.suit]} ${SUITS[v.suit]}` }), CARDS[v.top].rank <= 9 ? ` or a ${CARDS[v.top].rank}.` : '.')),
        v.drew != null ? h('button', { class: 'btn', type: 'button', 'data-f': 'pass', text: 'Keep it and pass', onclick: () => ctx.send({ pass: 1 }) })
          : h('button', { class: 'btn', type: 'button', 'data-f': 'draw', disabled: !mine, text: mine ? 'Draw a card' : 'Not your turn', onclick: () => ctx.send({ draw: 1 }) })]));
    tip.textContent = `You hold ${v.hand.length} ${v.hand.length === 1 ? 'card' : 'cards'}.`;
    const order = [...v.hand].sort((a, b) => (CARDS[a].suit ?? 9) - (CARDS[b].suit ?? 9) || CARDS[a].rank - CARDS[b].rank || a - b);
    patch(hand, JSON.stringify([order, v.can, naming]), () => order.map((id) => face(id, {
      disabled: !v.can.includes(id),
      onclick: () => { if (CARDS[id].rank === WILD) { naming = id; render(); } else ctx.send({ play: id }); },
    })));
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand) || !Array.isArray(msg.can)) return;
    if (msg.turn === msg.you && v?.turn !== msg.you) ctx.buzz(60);
    v = msg;
    render();
  });

  return { stop() {} };
}
