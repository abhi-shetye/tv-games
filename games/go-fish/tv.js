// Go Fish on the TV: the pond, the rank that was asked for last, and beside them everyone's cards and books.
// Hands stay on the phones, and a card fished from the pond is shown only to the player who drew it.
import { h, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor, cardName, RANKS } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { back } from '../../kit/cards.js';
import { rankName } from '../bluff/rules.js';
import * as G from './rules.js';

const END_MS = QUICK ? 1000 : 3500; // how long the last book stays up

export default function start(ctx) {
  const P = ctx.players;
  const s = QUICK ? G.newGame(P.length, Math.random, 5, 3) : G.newGame(P.length);
  const stock = h('div', { class: 'cards stack' }), stockNote = h('p', { class: 'big' });
  const want = h('div', { class: 'cards' }), wantNote = h('p', { class: 'big' });
  const zone = (title, ...kids) => h('div', { class: 'bluff-zone' }, h('h2', { class: 'tag', text: title }), kids);
  const ui = tvTable(ctx, 'rm gf', h('div', { class: 'bluff-table two' }, zone('The pond', stock, stockNote), zone('Asked for', want, wantNote)),
    'On your turn ask one player for a rank you hold. They hand over every card of it and you go again. If they have none, go fish: take a card from the pond. Four of a rank is a book. The most books wins.');
  let note = '', timer = 0, last = null; // last: { who, target, rank, res }, the ask the table is looking at

  // A card that was fished goes only to the phone that drew it.
  const viewOf = (i) => ({
    you: i, hand: s.hands[i], turn: s.over ? null : s.turn, ranks: G.ranksOf(s, i), ask: G.targets(s, i).map((t) => [t, P[t].name]),
    books: s.books[i], stock: s.stock.length, drew: last?.who === i ? last.res.drew : null, note,
  });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    stock.replaceChildren(...(s.stock.length ? Array.from({ length: Math.min(4, s.stock.length) }, back) : [h('span', { class: 'card none', 'aria-hidden': 'true' })]));
    stockNote.textContent = s.stock.length ? `${s.stock.length} ${s.stock.length === 1 ? 'card' : 'cards'}` : 'Empty';
    want.replaceChildren(h('span', { class: 'card want', 'aria-hidden': 'true', text: last ? RANKS[last.rank] : '?' }));
    wantNote.textContent = !last ? 'Nothing yet' : last.res.got ? `${P[last.target].name} had ${last.res.got}` : 'Go fish!';
    ui.list.replaceChildren(...P.map((p, i) => {
      const n = s.hands[i].length, books = [...s.books[i]].sort((a, b) => a - b).map((rank) => RANKS[rank]).join(' ');
      return rosterRow(p, { now: !s.over && s.turn === i, pts: s.books[i].length, tag: `${n} ${n === 1 ? 'card' : 'cards'}${books ? ` \u00B7 books ${books}` : ''}` });
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // was: the player who just asked. When the turn is still theirs, they go again.
  function go(text, was) {
    clearTimeout(timer);
    if (!s.over) return update(`${text} ${P[s.turn].name} ${s.turn === was ? 'goes again' : 'asks'}.`);
    ctx.sound.play('win');
    update(`${text} Every book is made.`);
    timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, s.books[i].length])),
      statsFor(P, (p, i) => ({ Books: s.books[i].length, 'Cards won': s.won[i], Fished: s.fished[i] }))), END_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    const res = G.ask(s, who, msg.ask, msg.rank);
    if (!res) return;
    last = { who, target: msg.ask, rank: msg.rank, res };
    const name = P[who].name, them = P[msg.ask].name;
    ctx.sound.play(res.books.length ? 'win' : res.got ? 'pickup' : 'tick');
    go(`${name} asks ${them} for ${rankName(msg.rank)}. ${res.got ? `${them} hands over ${res.got}.` : `Go fish! ${res.drew === null ? 'The pond is empty.' : res.lucky ? `${name} draws one, shows it and goes again.` : `${name} draws a card.`}`}`
      + res.books.map((rank) => ` ${name} lays down a book of ${rankName(rank)}.`).join(''), who);
  });

  update(`${P[s.turn].name} asks first.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      const who = G.skip(s);
      if (who !== null) go(`${P[who].name} is skipped.`);
    },
    stop() { clearTimeout(timer); },
  };
}
