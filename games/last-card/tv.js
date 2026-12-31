// Last Card on the TV: the top card, the suit to match, the way play runs and how many cards everyone holds.
import { h, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { back } from '../../kit/cards.js';
import { face, SHAPE } from './art.js';
import * as L from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const deal = QUICK ? 3 : 7;
  const s = L.newGame(P.length, Math.random, deal);
  const played = P.map(() => 0); // cards each player has put down
  const stock = h('div', { class: 'cards stack' }), stockNote = h('p', { class: 'big' });
  const pile = h('div', { class: 'cards' }), pileNote = h('p', { class: 'big' });
  const zone = (title, ...kids) => h('div', { class: 'bluff-zone' }, h('h2', { class: 'tag', text: title }), kids);
  const table = h('div', { class: 'bluff-table two' }, zone('Stock', stock, stockNote), zone('Top card', pile, pileNote));
  const ui = tvTable(ctx, 'lc', table, 'Play a card of the same suit or the same number as the top card. Skip jumps the next player, Flip turns the order round, +2 makes the next player draw two and miss a turn, and a Wild names any suit.');
  let note = '', timer = 0;

  const viewOf = (i) => ({
    hand: s.hands[i], can: L.playable(s, i), top: L.top(s), suit: s.suit, turn: s.over ? null : s.turn, you: i,
    drew: s.turn === i ? s.drew : null, counts: s.hands.map((x) => x.length), stock: s.stock.length, note,
  });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    stock.replaceChildren(...Array.from({ length: Math.min(4, Math.max(1, s.stock.length)) }, back));
    stockNote.textContent = `${s.stock.length} cards`;
    pile.replaceChildren(face(L.top(s), { suit: s.suit }));
    pileNote.textContent = `Match ${SHAPE[s.suit]} ${L.SUITS[s.suit]}`;
    ui.side.replaceChildren(h('p', { class: 'fine', text: `Play goes ${s.dir > 0 ? 'down' : 'up'} the list ${s.dir > 0 ? '\u2193' : '\u2191'}` }));
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, {
      now: !s.over && s.turn === i, pts: s.hands[i].length,
      tag: [!s.over && s.turn === i && 'Turn', s.hands[i].length === 1 && 'Last card'].filter(Boolean).join(' · '),
    })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  const next = () => `${P[s.turn].name} plays.`;

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || s.over) return;
    const name = P[who].name;
    if (msg.draw) {
      const res = L.draw(s, who);
      if (!res) return;
      ctx.sound.play('tick');
      return update(res.passed ? `${name} draws a card. ${next()}` : `${name} draws a card and may play it.`);
    }
    if (msg.pass) { if (s.drew != null && L.pass(s, who)) update(`${name} keeps the card. ${next()}`); return; }
    const res = L.play(s, who, msg.play, msg.suit);
    if (!res) return;
    played[who]++;
    if (s.over) {
      ctx.sound.play('win');
      update(`${name} plays the last card and wins.`);
      timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, -s.hands[i].length])),
        statsFor(P, (p, i) => ({ 'Cards left': s.hands[i].length, Played: played[i], Drawn: s.hands[i].length + played[i] - deal }))), 4000);
      return;
    }
    ctx.sound.play(res.hit == null ? 'tick' : 'bump');
    const did = res.rank === L.WILD ? `${name} plays a Wild and names ${L.SUITS[s.suit]}.`
      : res.rank === L.PLUS ? `${name} plays +2: ${P[res.hit].name} draws two and misses a turn.`
        : res.rank === L.SKIP ? `${name} skips ${P[res.hit].name}.`
          : res.rank === L.FLIP ? `${name} turns the order round.` : `${name} plays ${L.nameOf(msg.play)}.`;
    update(`${did}${res.left === 1 ? ` ${name} has one card left!` : ''} ${next()}`);
  });

  update(`${P[0].name} plays first.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (L.pass(s, s.turn)) update(next()); },
    stop() { clearTimeout(timer); },
  };
}
