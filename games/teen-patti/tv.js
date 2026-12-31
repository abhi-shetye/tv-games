// Teen Patti on the TV: the pot, who is blind, seen or packed, and the cards when a hand is shown.
import { h, token, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { face, back } from '../../kit/cards.js';
import * as T from './rules.js';

const SHOW_MS = QUICK ? 1500 : 7000; // how long the end of a hand stays up

export default function start(ctx) {
  const P = ctx.players;
  const m = T.newMatch(P.length, QUICK ? 2 : 5);
  const pot = h('p', { class: 'tp-pot' }), potNote = h('p', { class: 'big' });
  const seats = h('div', { class: 'tp-seats' });
  const table = h('div', { class: 'tp-table' }, h('div', { class: 'bluff-zone' }, h('h2', { class: 'tag', text: 'The pot' }), pot, potNote), seats);
  const ui = tvTable(ctx, 'tp', table, 'Chips only: no money is in this game. Everyone starts blind and pays the stake; once you look at your cards you pay double. From best to worst: trail (three of a rank), pure sequence (a run in one suit), sequence, colour (one suit), pair, high card.');
  let note = '', timer = 0;
  const handsWon = P.map(() => 0), bigPot = P.map(() => 0); // a shared pot counts for each winner

  const kindOf = (i) => T.KINDS[T.strength(m.round.cards[i])[0]];
  const shown = (i) => !!m.round.winners && m.round.why !== 'packed' && !m.round.packed[i]; // cards face up for all to see

  function viewOf(i) {
    const r = m.round, done = !!r.winners, open = r.seen[i] || shown(i);
    return {
      you: i, hand: m.hand, hands: m.hands, chips: m.chips[i], pot: r.pot, stake: r.stake, turn: done ? null : r.turn,
      seen: r.seen[i], packed: r.packed[i], cards: open ? r.cards[i] : null, kind: open ? kindOf(i) : null,
      opts: !done && r.turn === i ? T.options(m) : null, canSee: !done && !r.packed[i] && !r.seen[i], won: done && r.winners.includes(i), note,
    };
  }

  function update(text) {
    const r = m.round, done = !!r.winners;
    note = text;
    ui.say.textContent = text;
    pot.textContent = String(r.pot);
    potNote.textContent = `Hand ${m.hand} of ${m.hands}. The stake is ${r.stake}.`;
    seats.replaceChildren(...P.map((p, i) => h('div', { class: ['tp-seat', r.packed[i] && 'packed', done && r.winners.includes(i) && 'won'].filter(Boolean).join(' ') },
      h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name })),
      h('div', { class: 'cards' }, shown(i) ? r.cards[i].map((c) => face(c)) : [back(), back(), back()]),
      h('p', { class: 'tag', text: done && r.winners.includes(i) ? `Wins${shown(i) ? ` · ${kindOf(i)}` : ''}` : shown(i) ? kindOf(i) : r.packed[i] ? 'Packed' : r.seen[i] ? 'Seen' : 'Blind' }))));
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !done && r.turn === i, pts: m.chips[i], tag: !done && r.turn === i ? 'Turn' : m.loans[i] ? `Owes ${m.loans[i] * T.LOAN}` : '' })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function newHand() {
    const before = [...m.loans];
    T.deal(m);
    const lent = P.filter((p, i) => m.loans[i] > before[i]).map((p) => p.name);
    ctx.sound.play('start');
    update(`Hand ${m.hand} of ${m.hands}. Everyone pays ${T.BOOT}.${lent.length ? ` The house lends ${lent.join(' and ')} ${T.LOAN} chips.` : ''} ${P[m.round.turn].name} bets first.`);
  }

  function after(lead) {
    const r = m.round;
    if (!r.winners) return update(`${lead} ${P[r.turn].name} bets.`);
    const names = r.winners.map((i) => P[i].name).join(' and ');
    ctx.sound.play('win');
    for (const i of r.winners) { handsWon[i]++; bigPot[i] = Math.max(bigPot[i], r.pot); }
    update(`${lead} ${r.why === 'packed' ? `Everyone else has packed. ${names} takes the pot of ${r.pot}.` : `The cards are shown. ${names} ${r.winners.length > 1 ? 'share' : 'takes'} the pot of ${r.pot}${r.winners.length === 1 ? ` with a ${kindOf(r.winners[0]).toLowerCase()}` : ''}.`}`);
    timer = setTimeout(() => (m.over ? ctx.end(rankBy(P.map((p, i) => [p.id, T.net(m)[i]])),
      statsFor(P, (p, i) => ({ Chips: T.net(m)[i], 'Hands won': handsWon[i], 'Biggest pot': bigPot[i] }))) : newHand()), SHOW_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || typeof msg.do !== 'string') return;
    const blind = !m.round.seen[who], res = T.act(m, who, msg.do);
    if (!res) return;
    const name = P[who].name;
    if (msg.do === 'see') return update(`${name} looks at the cards. ${P[m.round.turn].name} bets.`);
    ctx.sound.play(msg.do === 'pack' ? 'out' : 'tick');
    after(msg.do === 'pack' ? `${name} packs.` : msg.do === 'show' ? `${name} pays ${res.paid} for a show.`
      : msg.do === 'raise' ? `${name} raises the stake to ${m.round.stake} and pays ${res.paid}.` : `${name} bets ${res.paid}${blind ? ' blind' : ''}.`);
  });

  newHand();
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { const r = m.round; if (!r.winners) { const name = P[r.turn].name; T.act(m, r.turn, 'pack'); after(`${name} packs.`); } },
    stop() { clearTimeout(timer); },
  };
}
