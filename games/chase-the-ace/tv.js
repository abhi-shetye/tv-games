// Chase the Ace on the TV: a seat for every player with one card face down. A King that blocks a swap is turned up
// at once; every other card is turned when the dealer has played.
import { h, token, namesText, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor, cardName, rankOf } from '../../kit/rules.js';
import { face, back } from '../../kit/cards.js';
import { rankName } from '../bluff/rules.js';
import * as C from './rules.js';

const SHOW_MS = QUICK ? 900 : 6000; // how long the turned cards stay up
const DID = { kept: 'Kept', swapped: 'Swapped', blocked: 'Blocked' };

export default function start(ctx) {
  const P = ctx.players;
  const s = C.newGame(P.length, Math.random, QUICK ? 2 : C.ROUNDS);
  const say = h('p', { class: 'status tk-say', role: 'status' });
  const seats = h('div', { class: 'tp-seats', style: `--cols:${P.length <= 6 ? P.length : Math.ceil(P.length / 2)}`, role: 'img', 'aria-label': 'Every player with one card, face down until the dealer has played. The line above says what is happening.' });
  ctx.root.append(h('div', { class: 'tp-table om ca' }, say, seats,
    h('p', { class: 'fine', text: `Keep your card, or swap it unseen with the next player. A King blocks a swap. The lowest card takes a strike: the Ace is the lowest. The fewest strikes after ${s.rounds} deals win.` })));
  let note = '', timer = 0;

  const nextOf = (i) => (i === s.dealer ? 'the deck' : P[(i + 1) % P.length].name);
  const turnLine = () => `${P[s.turn].name} keeps or swaps with ${nextOf(s.turn)}.`;
  const viewOf = (i) => ({
    you: i, card: s.cards[i], mine: s.turn === i, dealer: s.dealer === i, next: nextOf(i), shown: s.shown, lost: s.losers.includes(i),
    strikes: s.strikes[i], round: s.round, rounds: s.rounds, note,
  });

  function update(text) {
    note = text;
    say.textContent = text;
    seats.replaceChildren(...P.map((p, i) => {
      const now = s.turn === i, low = s.losers.includes(i);
      return h('div', { class: ['tp-seat', now && 'now', low && 'low', p.away && 'away'].filter(Boolean).join(' ') },
        h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name })),
        h('div', { class: 'cards' }, s.shown || s.kings.includes(i) ? face(s.cards[i]) : back()),
        h('p', { class: 'big', text: `${s.strikes[i]} ${s.strikes[i] === 1 ? 'strike' : 'strikes'}` }),
        h('p', { class: 'tag', text: [low ? 'Lowest card' : now ? 'To play' : DID[s.did[i]], s.dealer === i && 'Dealer', p.away && 'Away'].filter(Boolean).join(' \u00B7 ') }));
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // The news of a move. After the dealer's, the cards stay up for a moment; then the next deal, or the end.
  function did(who, res) {
    clearTimeout(timer);
    const name = P[who].name;
    const line = res.did === 'kept' ? `${name} keeps.`
      : res.did === 'blocked' ? `${name} asks to swap, but ${P[res.with].name} shows a King: no swap.`
        : `${name} swaps with ${res.with == null ? 'the deck' : P[res.with].name}.`;
    if (!res.losers) { ctx.sound.play('tick'); return update(`${line} ${turnLine()}`); }
    const low = s.cards[res.losers[0]], names = res.losers.map((i) => P[i].name);
    ctx.sound.play('out');
    update(`${line} ${names.length === 1 ? `${names[0]} has the lowest card, the ${cardName(low)}: a strike.` : `${namesText(names)} have the lowest cards, the ${rankName(rankOf(low))}: a strike each.`}`);
    timer = setTimeout(() => {
      if (C.next(s)) return update(`Deal ${s.round} of ${s.rounds}. ${P[s.dealer].name} deals. ${turnLine()}`);
      // The fewest strikes are best.
      ctx.end(rankBy(P.map((p, i) => [p.id, -s.strikes[i]])), statsFor(P, (p, i) => ({ Strikes: s.strikes[i], Swaps: s.swaps[i], Kept: s.keeps[i] })));
    }, SHOW_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    const res = C.act(s, who, msg.swap);
    if (res) did(who, res);
  });

  update(`Deal 1 of ${s.rounds}. ${P[s.dealer].name} deals. ${turnLine()}`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { const out = C.skip(s); if (out?.res) did(out.who, out.res); },
    stop() { clearTimeout(timer); },
  };
}
