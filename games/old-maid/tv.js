// Old Maid on the TV: a seat for every player with their cards face down, who takes from whom, and the pairs
// laid down. The card that moves is never shown; the Queen turns up only at the end.
import { h, token, places, QUICK } from '../../kit/pieces.js';
import { statsFor, cardName } from '../../kit/rules.js';
import { face, back } from '../../kit/cards.js';
import { rankName } from '../bluff/rules.js';
import * as O from './rules.js';

const END_MS = QUICK ? 1000 : 4500; // how long the Queen stays up
const SHOWN = 9; // the most card backs a seat draws; the number beside them is always the true count

export default function start(ctx) {
  const P = ctx.players;
  const s = O.newGame(P.length, Math.random, QUICK ? 5 : 13);
  const say = h('p', { class: 'status tk-say', role: 'status' });
  const seats = h('div', { class: 'tp-seats', style: `--cols:${P.length <= 4 ? P.length : Math.ceil(P.length / 2)}`, role: 'img', 'aria-label': 'Every player with their cards face down. The line above says what is happening.' });
  ctx.root.append(h('div', { class: 'tp-table om' }, say, seats,
    h('p', { class: 'fine', text: 'On your turn take one card, unseen, from the player before you. Two cards of the same rank are a pair and leave your hand by themselves. One Queen has no partner. Get rid of every card; whoever is left with the Queen has lost.' })));
  let note = '', timer = 0, last = null; // last: { who, card }, the card a phone has just taken

  function viewOf(i) {
    const mine = !s.over && s.turn === i, from = mine ? O.source(s) : null;
    return {
      you: i, hand: s.hands[i], turn: s.over ? null : s.turn, from: from === null ? null : { name: P[from].name, cards: s.hands[from].length },
      drew: last?.who === i ? last.card : null, pairs: s.pairs[i], place: s.out.includes(i) ? s.out.indexOf(i) + 1 : null, lost: s.loser === i, note,
    };
  }

  function update(text) {
    note = text;
    say.textContent = text;
    const from = s.over ? null : O.source(s);
    seats.replaceChildren(...P.map((p, i) => {
      const n = s.hands[i].length, out = s.out.indexOf(i), now = !s.over && s.turn === i;
      return h('div', { class: ['tp-seat', out >= 0 && 'packed', now && 'now', p.away && 'away'].filter(Boolean).join(' ') },
        h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name })),
        h('div', { class: 'cards' }, s.loser === i ? s.hands[i].map((card) => face(card)) : n ? Array.from({ length: Math.min(n, SHOWN) }, back) : h('span', { class: 'card none' })),
        h('p', { class: 'big', text: s.loser === i ? 'The Old Maid' : out >= 0 ? `Out ${places(out)}` : `${n} ${n === 1 ? 'card' : 'cards'}` }),
        h('p', { class: 'tag', text: [now ? `Takes from ${P[from].name}` : `${s.pairs[i]} ${s.pairs[i] === 1 ? 'pair' : 'pairs'}`, p.away && 'Away'].filter(Boolean).join(' \u00B7 ') }));
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // The news of a draw. Then the game waits for the next player, or ends with the Queen face up.
  function took(who, res) {
    clearTimeout(timer);
    last = { who, card: res.card };
    const name = P[who].name, did = `${name} takes a card from ${P[res.from].name}${res.pair === null ? '.' : ` and lays down a pair of ${rankName(res.pair)}.`}`;
    const gone = [res.from, who].filter((i) => !s.hands[i].length).map((i) => ` ${P[i].name} is out of cards.`).join('');
    if (!s.over) { ctx.sound.play(res.pair === null ? 'tick' : 'pickup'); return update(`${did}${gone} ${P[s.turn].name} takes from ${P[O.source(s)].name}.`); }
    ctx.sound.play('out');
    update(`${did}${gone} ${P[s.loser].name} is left with the ${cardName(s.hands[s.loser][0])}: the Old Maid.`);
    // Out first is best; the player with the Queen is last.
    timer = setTimeout(() => ctx.end([...s.out.map((i) => [P[i].id]), [P[s.loser].id]],
      statsFor(P, (p, i) => ({ 'The Queen': s.loser === i ? 'Left with her' : 'Safe', Pairs: s.pairs[i], 'Cards taken': s.draws[i] }))), END_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    const res = O.draw(s, who, msg.take);
    if (res) took(who, res);
  });

  const early = s.out.map((i) => P[i].name);
  update(`${early.length ? `${early.join(' and ')} laid down every card at the deal. ` : ''}The first pairs are down. ${P[s.turn].name} takes a card from ${P[O.source(s)].name}.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { const out = O.skip(s); if (out) took(out.who, out); },
    stop() { clearTimeout(timer); },
  };
}
