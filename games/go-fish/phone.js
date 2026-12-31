// Go Fish on a phone: your hand, and a button for each player you can ask. Tap a card to pick its rank, then tap
// the player to ask for it.
import { h, patch } from '../../kit/pieces.js';
import { cardName, rankOf, RANKS } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';
import { rankName } from '../bluff/rules.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const hand = h('div', { class: 'bluff-hand', role: 'group', 'aria-label': 'Your cards. Pick one to choose its rank.' });
  const asks = h('div', { class: 'gf-asks', role: 'group', 'aria-label': 'Ask a player' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, hand, asks, tip);
  let v = null, rank = null;

  function render() {
    const mine = v.turn === v.you;
    if (!v.ranks.includes(rank)) rank = mine && v.ranks.length === 1 ? v.ranks[0] : null; // one rank in the hand: it is picked for you
    say.textContent = !mine ? `${v.note}${v.drew === null ? '' : ` You drew the ${cardName(v.drew)}.`}`
      : rank === null ? `Your turn. Pick a card, then the player to ask for that rank.${v.drew === null ? '' : ` You drew the ${cardName(v.drew)}.`}`
        : `Who do you ask for ${rankName(rank)}?`;
    const order = [...v.hand].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
    patch(hand, JSON.stringify([order, rank, mine]), () => order.map((card) => face(card, { pressed: rankOf(card) === rank, disabled: !mine, onclick: () => { rank = rankOf(card) === rank ? null : rankOf(card); render(); } })));
    patch(asks, JSON.stringify([v.ask, rank, mine]), () => (mine ? v.ask.map(([seat, name]) => h('button', {
      class: 'btn', type: 'button', 'data-f': `ask${seat}`, disabled: rank === null, onclick: () => ctx.send({ ask: seat, rank }),
    }, rank === null ? `Ask ${name}` : `Ask ${name} for ${rankName(rank)}`)) : []));
    const books = [...v.books].sort((a, b) => a - b).map((r) => RANKS[r]).join(', ');
    tip.textContent = `${v.books.length ? `Your books: ${books}.` : 'You have no book yet: four of a rank makes one.'} The pond has ${v.stock} ${v.stock === 1 ? 'card' : 'cards'}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand) || !Array.isArray(msg.ranks) || !Array.isArray(msg.ask)) return;
    if (msg.turn === msg.you && v?.turn !== v?.you) ctx.buzz(60); // your turn starts
    v = msg;
    render();
  });

  return { stop() {} };
}
