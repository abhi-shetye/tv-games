// President on a phone: your hand from the lowest card to the highest, a button to play the cards you picked and
// a button to pass. On a pile, one tap picks as many cards of that rank as the pile needs.
import { h, patch, places } from '../../kit/pieces.js';
import { rankOf } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';
import { power } from '../../kit/tricks.js';
import { rankName } from '../bluff/rules.js';
import { fits, article } from './rules.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const acts = h('div', { class: 'bluff-acts' });
  const tip = h('p', { class: 'fine' });
  const hand = h('div', { class: 'bluff-hand', role: 'group', 'aria-label': 'Your cards, the lowest first' });
  ctx.root.append(say, acts, tip, hand);
  const picked = new Set();
  let v = null;

  // Cards of one rank only. On a pile the tap picks as many of that rank as the pile needs, when you hold them.
  function toggle(card) {
    const same = v.hand.filter((o) => rankOf(o) === rankOf(card)), need = v.pile?.cards.length ?? 0;
    if (picked.has(card)) picked.delete(card);
    else {
      for (const o of [...picked]) if (rankOf(o) !== rankOf(card)) picked.delete(o);
      if (need > 1 && same.length >= need && !same.some((o) => picked.has(o))) same.slice(0, need).forEach((o) => picked.add(o));
      else if (picked.size < 4) picked.add(card);
    }
    render();
  }

  function render() {
    const mine = v.turn === v.you, n = picked.size, need = v.pile?.cards.length ?? 0;
    const ok = mine && fits([...picked], v.pile?.cards);
    const beat = v.pile ? `${need === 1 ? article(rankOf(v.pile.cards[0])) : need} ${rankName(rankOf(v.pile.cards[0]), need)} from ${v.pile.by}` : '';
    say.textContent = v.place ? (v.place === 1 ? 'You are out of cards first. You are the President!' : `You are out of cards, ${places(v.place - 1)} of ${v.players}.`)
      : !mine ? v.note
        : !v.pile ? 'Your turn. Lead one card, or two, three or four of the same rank.'
          : v.can ? `Your turn. Beat ${beat} with ${need === 1 ? 'a higher card' : `${need} higher cards of one rank`}, or pass.` : `You cannot beat ${beat}. Pass.`;
    patch(acts, JSON.stringify([ok, mine, n, [...picked][0], !!v.pile]), () => [
      h('button', { class: 'btn', type: 'button', 'data-f': 'play', disabled: !ok, onclick: () => ctx.send({ play: [...picked] }) },
        ok ? `Play ${n === 1 ? 'the' : n} ${rankName(rankOf([...picked][0]), n)}` : !mine ? 'Not your turn' : n ? 'Those do not fit' : 'Pick cards to play'),
      h('button', { class: 'btn quiet', type: 'button', 'data-f': 'pass', disabled: !mine || !v.pile, onclick: () => ctx.send({ pass: 1 }) }, 'Pass'),
    ]);
    tip.textContent = `You hold ${v.hand.length} ${v.hand.length === 1 ? 'card' : 'cards'}. The Ace is highest and the Two lowest.`;
    const order = [...v.hand].sort((a, b) => power(a) - power(b) || a - b);
    patch(hand, JSON.stringify([order, [...picked], mine]), () => order.map((card) => face(card, { pressed: picked.has(card), disabled: !mine, onclick: () => toggle(card) })));
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand)) return;
    if (msg.turn === msg.you && v?.turn !== v?.you) ctx.buzz(60); // your turn starts
    v = msg;
    for (const card of picked) if (!v.hand.includes(card)) picked.delete(card);
    if (v.turn !== v.you) picked.clear();
    render();
  });

  return { stop() {} };
}
