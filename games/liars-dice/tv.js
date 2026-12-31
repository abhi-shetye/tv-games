// Liar's Dice on the TV: a seat for every player with their dice face down, the bid in very large print, and
// every die face up when someone calls Liar. A player sees their own dice on their phone only.
import { h, token, QUICK } from '../../kit/pieces.js';
import { die } from '../../kit/die.js';
import { statsFor } from '../../kit/rules.js';
import * as L from './rules.js';

const SHOW_MS = QUICK ? 1500 : 4000; // how long the dice stay face up after a call

export default function start(ctx) {
  const P = ctx.players;
  // The test game must end in about 15 seconds, and a round costs the table only one die:
  // so two dice each for two players, and one die each for more.
  const s = L.newGame(P.length, !QUICK ? L.DICE : P.length > 2 ? 1 : 2);
  let line = '', timer = 0;
  const calls = Array(P.length).fill(0), callsWon = Array(P.length).fill(0), held = Array(P.length).fill(0); // held: bids called that were true

  const bidBox = h('div', { class: 'ld-bid' });
  const byBox = h('p', { class: 'ld-by' });
  const say = h('p', { class: 'status', role: 'status' });
  const seats = h('ol', { class: 'ld-seats', style: `--cols:${P.length <= 3 ? P.length : Math.ceil(P.length / 2)}` });
  ctx.root.append(h('div', { class: 'ld' }, h('div', { class: 'ld-top' }, bidBox, byBox, say), seats,
    h('p', { class: 'fine', text: 'A bid says how many dice on the whole table show one face. Raise it, or call Liar. Ones are not wild. Lose a call and you lose a die.' })));

  const name = (i) => P[i].name;
  const live = () => !s.shown && s.winner == null;
  const viewOf = (i) => ({
    dice: s.dice[i], total: L.onTable(s), turn: live() ? P[s.turn].id : null,
    bid: s.bid && { n: s.bid.n, face: s.bid.face, by: P[s.bid.by].id }, shown: !!s.shown, over: s.winner != null, line,
  });

  function seat(p, i) {
    const r = s.shown, mine = s.dice[i], now = live() && s.turn === i;
    const tag = !mine.length ? 'Out' : r ? (r.loser === i ? 'Loses a die' : r.caller === i || r.bidder === i ? 'Was right' : '')
      : now ? 'Turn' : mine.length === 1 ? '1 die' : `${mine.length} dice`;
    return h('li', { class: ['ld-seat', now && 'now', !mine.length && 'out', p.away && 'away'].filter(Boolean).join(' ') },
      h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name }), h('span', { class: 'tag', text: [tag, p.away && 'Away'].filter(Boolean).join(' · ') })),
      h('div', { class: 'dice' }, mine.map((d) => {
        const el = die(r ? d : 0); // face down until a call
        if (r && d === r.face) el.classList.add('hit'); // a ring round every die that counts for the bid
        return el;
      })),
      r && mine.length ? h('span', { class: 'vh', text: `Shows ${mine.join(', ')}.` }) : null);
  }

  function update(text) {
    line = text;
    say.textContent = text;
    const b = s.bid;
    bidBox.replaceChildren(...(b ? [h('p', { text: L.cap(L.bidText(b.n, b.face)) }), die(b.face)] : [h('p', { text: 'No bid yet' })]));
    byBox.replaceChildren(...(b ? [token(P[b.by].token, name(b.by)), h('span', { text: `bid by ${name(b.by)}` })] : []));
    seats.className = `ld-seats${s.shown ? ' shown' : ''}`;
    seats.replaceChildren(...P.map(seat));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function doBid(i, n, face) {
    if (!L.bid(s, i, n, face)) return;
    ctx.sound.play('tick');
    update(`${name(i)} bids ${L.bidText(n, face)}. ${name(s.turn)}: raise it or call Liar.`);
  }

  function doCall(i) {
    const r = L.call(s, i);
    if (!r) return;
    const won = s.winner != null;
    calls[i]++;
    if (r.truth) held[r.bidder]++;
    else callsWon[i]++;
    ctx.sound.play(won ? 'win' : r.truth ? 'out' : 'burst');
    update(`${name(i)} calls Liar on ${name(r.bidder)}'s ${L.bidText(r.n, r.face)}. The table shows ${L.bidText(r.count, r.face)}: the bid was ${r.truth ? 'true' : 'a lie'}. `
      + `${name(r.loser)} loses ${s.left[r.loser] ? 'a die' : 'the last die and is out'}.${won ? ` ${name(s.winner)} wins.` : ''}`);
    timer = setTimeout(() => {
      if (won) {
        return ctx.end(L.ranking(s).map((group) => group.map((k) => P[k].id)),
          statsFor(P, (p, k) => ({ 'Dice left': s.left[k], 'Calls won': `${callsWon[k]} of ${calls[k]}`, 'Bids held': held[k] })));
      }
      L.nextRound(s);
      ctx.sound.play('start');
      update(`New dice for everyone. ${name(s.turn)} opens the bidding.`);
    }, SHOW_MS);
  }

  // Untrusted: the rules check whose turn it is and that the bid is a raise.
  ctx.onInput((id, msg) => {
    const i = P.findIndex((p) => p.id === id);
    if (i < 0 || !msg || typeof msg !== 'object') return;
    if (msg.call === 1) doCall(i);
    else if (Array.isArray(msg.bid)) doBid(i, msg.bid[0], msg.bid[1]);
  });

  update(`Everyone has ${s.left[0] === 1 ? 'one die' : `${s.left[0]} dice`}. Look at yours on your phone. ${name(s.turn)} opens the bidding.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    // For a player who has wandered off: the lowest raise, or a call when the bid cannot go higher.
    skip() {
      if (!live()) return;
      const low = L.lowestRaise(s.bid, L.onTable(s));
      if (low) doBid(s.turn, low.n, low.face);
      else doCall(s.turn);
    },
    stop() { clearTimeout(timer); },
  };
}
