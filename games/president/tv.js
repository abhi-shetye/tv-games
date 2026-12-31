// President on the TV: the cards to beat in the middle, and beside them how many cards everyone holds and who
// is out already. Hands stay on the phones.
import { h, rosterRow, places, QUICK } from '../../kit/pieces.js';
import { statsFor, rankOf } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { face } from '../../kit/cards.js';
import { rankName } from '../bluff/rules.js';
import * as R from './rules.js';

const END_MS = QUICK ? 1000 : 3500; // how long the last play stays up
const WORDS = ['', '', 'two', 'three', 'four'];
const setText = (cards) => `${WORDS[cards.length] || R.article(rankOf(cards[0]))} ${rankName(rankOf(cards[0]), cards.length)}`; // "two Kings", "an Eight"

export default function start(ctx) {
  const P = ctx.players;
  const s = R.newGame(P.length, Math.random, QUICK ? 5 : 0);
  const pile = h('div', { class: 'cards played' }), pileNote = h('p', { class: 'big' });
  const ui = tvTable(ctx, 'rm pr', h('div', { class: 'bluff-table' }, h('div', { class: 'bluff-zone' }, h('h2', { class: 'tag', text: 'To beat' }), pile, pileNote)),
    'Play one card, or two, three or four of the same rank. The next player beats it with as many cards of a higher rank, or passes. The Ace is highest and the Two lowest. When everyone has passed, the pile is cleared and the last to play leads. The first to play every card is the President.');
  let note = '', timer = 0;
  const passed = new Set(); // who has passed since the last play, for the list

  const viewOf = (i) => ({
    you: i, hand: s.hands[i], turn: s.over ? null : s.turn, pile: s.pile && { cards: s.pile.cards, by: P[s.pile.by].name, mine: s.pile.by === i },
    can: R.canPlay(s, i), place: s.out.includes(i) ? s.out.indexOf(i) + 1 : null, players: P.length, note,
  });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    pile.replaceChildren(...(s.pile ? s.pile.cards.map((card) => face(card)) : [h('span', { class: 'card none', 'aria-hidden': 'true' })]));
    pileNote.textContent = s.pile ? `${setText(s.pile.cards).replace(/^./, (ch) => ch.toUpperCase())}, from ${P[s.pile.by].name}` : s.over ? '' : `Nothing: ${P[s.turn].name} leads`;
    ui.list.replaceChildren(...P.map((p, i) => {
      const n = s.hands[i].length, place = s.out.indexOf(i), now = !s.over && s.turn === i;
      return rosterRow(p, { now, pts: n || '', tag: place === 0 ? 'President' : place >= 0 ? `Out ${places(place)}` : now ? (s.pile ? 'To beat it' : 'Leads') : passed.has(i) ? 'Passed' : n === 1 ? 'One card left' : '' });
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function go(text) {
    clearTimeout(timer);
    if (!s.over) return update(`${text} ${P[s.turn].name} ${s.pile ? 'is next' : 'leads'}.`);
    ctx.sound.play('win');
    update(`${text} ${P[s.out.at(-1)].name} is left with cards. ${P[s.out[0]].name} is the President.`);
    timer = setTimeout(() => ctx.end(s.out.map((i) => [P[i].id]), statsFor(P, (p, i) => ({ 'Cards left': s.hands[i].length, Plays: s.plays[i], Passes: s.passes[i] }))), END_MS);
  }

  function played(who, cards, res, led) {
    passed.clear();
    ctx.sound.play(res.place ? 'pickup' : 'tick');
    go(`${P[who].name} ${led ? 'leads' : 'beats it with'} ${setText(cards)}.${res.place === 1 ? ` ${P[who].name} is out of cards first!` : res.place ? ` ${P[who].name} is out of cards, ${places(res.place - 1)}.` : res.left === 1 ? ` ${P[who].name} has one card left.` : ''}`);
  }
  function passes(who, res) {
    passed.add(who);
    if (res.cleared) passed.clear();
    ctx.sound.play(res.cleared ? 'bump' : 'tick');
    go(`${P[who].name} passes.${res.cleared ? ' Nobody beats it: the pile is cleared.' : ''}`);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    const led = !s.pile;
    if (msg.pass === 1) { const res = R.pass(s, who); if (res) passes(who, res); return; }
    const res = R.play(s, who, msg.play);
    if (res) played(who, msg.play, res, led);
  });

  update(`${P[s.turn].name} holds the lowest card and leads.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      const led = !s.pile, out = R.skip(s);
      if (!out) return;
      if (out.card === null) passes(out.who, out.res); else played(out.who, [out.card], out.res, led);
    },
    stop() { clearTimeout(timer); },
  };
}
