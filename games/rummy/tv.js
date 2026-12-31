// Rummy on the TV: the stock, the top of the discard pile and whose turn it is. Hands stay on the phones
// until the game ends; then every hand is laid out with its melds.
import { h, token, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor, cardName } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { face, back } from '../../kit/cards.js';
import * as R from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const s = R.newGame(P.length, Math.random, QUICK ? 3 : R.ROUNDS);
  const stock = h('div', { class: 'cards stack' }), stockNote = h('p', { class: 'big' });
  const pile = h('div', { class: 'cards' }), pileNote = h('p', { class: 'big' });
  const zone = (title, ...kids) => h('div', { class: 'bluff-zone' }, h('h2', { class: 'tag', text: title }), kids);
  const table = h('div', { class: 'rm-table' }, h('div', { class: 'bluff-table two' }, zone('Stock', stock, stockNote), zone('Discard pile', pile, pileNote)));
  const ui = tvTable(ctx, 'rm', table, 'On your turn take the top of the stock or of the pile, then discard one card. Go out when all seven cards sit in sets (the same rank) and runs (one suit, in a row). A joker stands for any card.');
  let note = '', timer = 0;

  function viewOf(i) {
    const best = R.arrange(s.hands[i]);
    return {
      melds: best.melds, loose: best.loose, points: best.points, you: i, turn: s.over ? null : s.turn, phase: s.phase,
      top: s.pile[s.pile.length - 1] ?? null, took: s.turn === i ? s.took : null, outs: R.outs(s, i), stock: s.stock.length, round: s.round + 1, note,
    };
  }

  function update(text) {
    note = text;
    ui.say.textContent = text;
    stock.replaceChildren(...Array.from({ length: Math.min(4, Math.max(1, s.stock.length)) }, back));
    stockNote.textContent = `${s.stock.length} cards`;
    const top = s.pile[s.pile.length - 1];
    pile.replaceChildren(top == null ? h('span', { class: 'card none', 'aria-hidden': 'true' }) : face(top));
    pileNote.textContent = top == null ? 'Empty' : cardName(top);
    const loose = s.over ? P.map((p, i) => R.arrange(s.hands[i]).points) : null;
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, {
      now: !s.over && s.turn === i, pts: loose ? loose[i] : '',
      tag: s.over ? (s.winner === i ? 'Out' : 'Loose points') : s.turn === i ? (s.phase === 'draw' ? 'Draws' : 'Discards') : '',
    })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // The end: every hand face up, melds first, best hand on top.
  function finish(text) {
    const order = P.map((p, i) => ({ p, i, best: R.arrange(s.hands[i]) })).sort((a, b) => (b.i === s.winner) - (a.i === s.winner) || a.best.points - b.best.points);
    table.replaceChildren(h('div', { class: 'rm-shown' }, order.map(({ p, best }) => h('div', { class: 'rm-row' },
      token(p.token, p.name), h('span', { class: 'name', text: p.name }),
      h('div', { class: 'rm-hand' }, best.melds.map((meld) => h('span', { class: 'rm-meld' }, meld.map((c) => face(c)))), best.loose.length ? h('span', { class: 'rm-meld loose' }, best.loose.map((c) => face(c))) : null)))));
    ctx.sound.play('win');
    update(text);
    const best = s.hands.map((hand) => R.arrange(hand));
    timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, s.winner === i ? 1 : -best[i].points])),
      statsFor(P, (p, i) => ({ 'Points left': best[i].points, Melds: best[i].melds.length, 'Loose cards': best[i].loose.length }))), 8000);
  }

  const next = () => `${P[s.turn].name} draws.`;
  const timeUp = () => finish(`Nobody went out in ${s.rounds} turns each. The fewest loose points win.`);

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || s.over) return;
    const name = P[who].name;
    if (msg.draw) {
      const res = R.draw(s, who, msg.draw === 'pile');
      if (!res) return;
      ctx.sound.play('tick');
      return update(msg.draw === 'pile' ? `${name} takes the ${cardName(res.card)} from the pile.` : `${name} draws from the stock.`);
    }
    const res = R.discard(s, who, msg.discard);
    if (!res) return;
    ctx.sound.play('tick');
    if (res.out) return finish(`${name} discards the ${cardName(msg.discard)} and goes out. ${name} wins.`);
    if (s.over) return timeUp();
    update(`${name} discards the ${cardName(msg.discard)}. ${next()}`);
  });

  update(`${P[0].name} draws first.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (s.over) return; R.pass(s); if (s.over) timeUp(); else update(next()); },
    stop() { clearTimeout(timer); },
  };
}
