// Twenty-One on the TV: the dealer's hand at the top and a seat for every player. Everyone plays at the same
// time on their phone, against the dealer. Chips only: no money is in this game.
import { h, token, countdown, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { face, back } from '../../kit/cards.js';
import * as T from './rules.js';

const PLAY_MS = QUICK ? 4000 : 20000; // time to hit or stand
const CUT_MS = 800; // nobody left to wait for: the table sees the last card, then the dealer plays
const SHOW_MS = QUICK ? 1000 : 3000; // how long the result of a hand stays up
const WORDS = { play: 'Playing', stand: 'Stands', bust: 'Bust', push: 'Stand-off' };

export default function start(ctx) {
  const P = ctx.players;
  const m = T.newMatch(P.length, QUICK ? 2 : T.HANDS);
  const count = h('p', { class: 'tag' });
  const clock = countdown((left) => { if (!m.round.done && left > 0 && left <= 3) ctx.sound.play('tick'); });
  const say = h('p', { class: 'status to-say', role: 'status' });
  const dealer = h('div', { class: 'to-dealer' });
  const seats = h('div', { class: `to-seats${P.length <= 4 ? ' few' : ''}`, style: `--cols:${Math.min(4, P.length)}` });
  ctx.root.append(h('div', { class: 'to' },
    h('div', { class: 'to-top' }, dealer, h('div', {}, h('div', { class: 'game-head' }, count, clock.el), say)), seats));
  let note = '', timer = 0, deadline = 0;
  const won = Array(P.length).fill(0), busts = Array(P.length).fill(0);

  // ---------- what each phone is told ----------

  // The dealer's hidden card goes out only when the hand is over.
  function viewOf(i) {
    const r = m.round;
    return {
      hand: m.hand, hands: m.hands, done: r.done, ms: r.done ? 0 : Math.max(0, deadline - Date.now()),
      cards: r.cards[i], total: T.total(r.cards[i]), state: r.state[i], natural: T.natural(r.cards[i]),
      dealer: r.done ? r.dealer : [r.dealer[0]], dealerTotal: r.done ? T.total(r.dealer) : null,
      result: r.done ? r.result[i] : null, gain: r.done ? r.gain[i] : null, bet: T.BET, chips: m.chips[i], owes: m.loans[i] * T.LOAN,
    };
  }
  const tell = (i) => ctx.send(P[i].id, viewOf(i));
  const tellAll = () => P.forEach((p, i) => tell(i));

  // ---------- drawing ----------

  // The word for a seat: how the player stands while the hand is on, then what the hand did to their chips.
  function wordOf(i) {
    const r = m.round;
    if (!r.done || r.result[i] === 'bust' || r.result[i] === 'push') return WORDS[r.done ? r.result[i] : r.state[i]];
    return r.gain[i] > 0 ? `Wins ${r.gain[i]}` : `Loses ${-r.gain[i]}`;
  }

  function paint() {
    const r = m.round, d = T.total(r.dealer);
    count.textContent = `Hand ${m.hand} of ${m.hands}`;
    say.textContent = note;
    dealer.replaceChildren(
      h('div', { class: 'sum' }, h('h2', { text: 'Dealer' }), h('b', { text: r.done ? String(d) : '?' }),
        h('span', { class: 'tag', text: !r.done ? 'One card is face down' : T.natural(r.dealer) ? '21 with two cards' : d > 21 ? 'Bust' : 'Stands' })),
      h('div', { class: 'cards' }, r.done ? r.dealer.map((c) => face(c)) : [face(r.dealer[0]), back()]));
    seats.replaceChildren(...P.map((p, i) => h('div', { class: ['to-seat', r.state[i] === 'bust' && 'bust', r.done && r.gain[i] > 0 && 'won', p.away && 'away'].filter(Boolean).join(' ') },
      h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name })),
      h('div', { class: 'cards' }, r.cards[i].map((c) => face(c))),
      h('p', { class: 'sum' }, h('b', { text: String(T.total(r.cards[i])) }), h('span', { class: 'tag', text: [wordOf(i), p.away && 'Away'].filter(Boolean).join(' · ') })),
      h('p', { class: 'chips', text: `${m.chips[i]} chips${m.loans[i] ? ` · owes ${m.loans[i] * T.LOAN}` : ''}` }))));
  }

  // ---------- the hands ----------

  function deal() {
    const before = [...m.loans];
    T.deal(m);
    const lent = P.filter((p, i) => m.loans[i] > before[i]).map((p) => p.name);
    deadline = Date.now() + PLAY_MS;
    clock.set(PLAY_MS);
    note = `Everyone bets ${T.BET}.${lent.length ? ` The house lends ${lent.join(' and ')} ${T.LOAN} chips.` : ''} Hit or stand on your phone. You have ${PLAY_MS / 1000} seconds.`;
    ctx.sound.play('start');
    paint();
    tellAll();
    timer = setTimeout(settle, PLAY_MS);
    check();
  }

  // Everyone has stood or is bust (a player who is away is not waited for): the clock is cut short.
  function check() {
    if (P.some((p, i) => m.round.state[i] === 'play' && !p.away)) return;
    clearTimeout(timer);
    clock.set(0);
    timer = setTimeout(settle, Math.min(CUT_MS, Math.max(0, deadline - Date.now())));
  }

  function settle() {
    clearTimeout(timer);
    clock.set(0);
    const r = T.settle(m), d = T.total(r.dealer);
    r.gain.forEach((gain, i) => { if (gain > 0) won[i]++; if (r.result[i] === 'bust') busts[i]++; });
    const winners = P.filter((p, i) => r.gain[i] > 0).map((p) => p.name);
    const who = !winners.length ? 'Nobody wins this hand.' : winners.length === P.length ? 'Everyone wins.'
      : winners.length > 3 ? `${winners.length} players win.` : `${winners.join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}.`;
    note = `${T.natural(r.dealer) ? 'The dealer has 21 with two cards.' : d > 21 ? `The dealer is bust with ${d}.` : `The dealer stands on ${d}.`} ${who}`;
    ctx.sound.play(winners.length ? 'win' : 'out');
    paint();
    tellAll();
    timer = setTimeout(() => (m.over ? ctx.end(rankBy(P.map((p, i) => [p.id, T.net(m)[i]])),
      statsFor(P, (p, i) => ({ Chips: T.net(m)[i], 'Hands won': `${won[i]} of ${m.hands}`, Busts: busts[i] }))) : deal()), SHOW_MS);
  }

  // ---------- input from the phones (untrusted: the rules check it) ----------

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || !T.act(m, who, msg.do)) return;
    ctx.sound.play(m.round.state[who] === 'bust' ? 'out' : 'tick');
    paint();
    tell(who);
    check();
  });

  deal();
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) tell(i); },
    stop() { clearTimeout(timer); clock.stop(); },
  };
}
