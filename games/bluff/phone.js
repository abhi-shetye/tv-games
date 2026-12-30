// Bluff on a phone: your hand, a button to play the cards you picked and a button to call bluff.
import { h, patch } from '../../kit/pieces.js';
import { rankName } from './rules.js';
import { face } from '../../kit/cards.js';

export default function start(ctx) {
  const me = ctx.me.id;
  const other = (id) => ctx.players.find((p) => p.id === id)?.name ?? 'Someone';
  const who = (id) => (id === me ? 'You' : other(id)); // at the start of a sentence
  const whom = (id) => (id === me ? 'you' : other(id)); // later in a sentence
  const cards = (n) => `${n} ${n === 1 ? 'card' : 'cards'}`;

  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const acts = h('div', { class: 'bluff-acts' });
  const tip = h('p', { class: 'fine' });
  const hand = h('div', { class: 'bluff-hand', role: 'group', 'aria-label': 'Your cards' });
  ctx.root.append(say, acts, tip, hand);

  const picked = new Set();
  let v = null, waiting = 0;

  function toggle(card) {
    if (picked.has(card)) picked.delete(card);
    else if (picked.size < 4) picked.add(card);
    render();
  }

  function render() {
    const mine = v.turn === me;
    const n = picked.size;
    const busy = !!v.shown || !!v.winner;
    const canPlay = mine && !busy && !v.out && v.wait <= 0 && n >= 1;
    const canCall = !!v.last && v.last.by !== me && !busy;
    const last = v.last ? `${who(v.last.by)} played ${v.last.n} as ${rankName(v.last.rank, v.last.n)}.` : '';

    say.textContent = v.winner ? (v.winner === me ? 'You are out of cards. You win!' : `${other(v.winner)} is out of cards and wins.`)
      : v.shown ? `${who(v.shown.caller)} called bluff on ${whom(v.shown.accused)}. ${v.shown.lied ? 'It was a bluff.' : 'It was the truth.'} ${who(v.shown.loser)} ${v.shown.loser === me ? 'take' : 'takes'} ${cards(v.shown.took)}.`
      : v.out ? (v.last.by === me ? 'Your last cards are down. You win if nobody calls bluff.' : `${last} Those were their last cards. Call bluff now, or they win.`)
      : mine ? `Your turn. Play 1 to 4 cards as ${rankName(v.rank)}. ${last}`
      : `${other(v.turn)} plays next. ${last}`;

    patch(acts, JSON.stringify([canPlay, mine, n, v.rank, canCall, v.last?.by]), () => [
      h('button', { class: 'btn', type: 'button', 'data-f': 'play', disabled: !canPlay, onclick: () => ctx.send({ play: [...picked] }) },
        n ? `Play ${n} as ${rankName(v.rank, n)}` : mine ? 'Pick cards to play' : 'Not your turn'),
      h('button', { class: 'btn warn', type: 'button', 'data-f': 'call', disabled: !canCall, onclick: () => ctx.send({ call: 1 }) },
        canCall ? `Call bluff on ${other(v.last.by)}` : 'Call bluff'),
    ]);

    tip.textContent = mine && !busy && v.wait > 0 ? 'The others get a moment to call bluff before you can play.'
      : `You hold ${cards(v.hand.length)}. The pile has ${v.pile}.${n === 4 ? ' Four is the most you can play at once.' : ''}`;
    patch(hand, JSON.stringify([v.hand, [...picked]]), () => v.hand.map((card) => face(card, { pressed: picked.has(card), onclick: () => toggle(card) })));
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.hand)) return;
    if (msg.buzz) ctx.buzz(msg.buzz);
    const myTurnNow = msg.turn === me && v?.turn !== me;
    v = msg;
    for (const card of picked) if (!v.hand.includes(card)) picked.delete(card);
    clearTimeout(waiting);
    if (v.wait > 0) waiting = setTimeout(() => { v.wait = 0; render(); }, v.wait); // the Play button opens when the others have had time to call
    if (myTurnNow) ctx.buzz(60);
    render();
  });

  return { stop() { clearTimeout(waiting); } };
}
