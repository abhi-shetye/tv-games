// Sevens on the TV: four rows, one for each suit, with a place for every card from the Ace to the King. The table
// sees the runs grow from the sevens. Hands stay on the phones; the list says how many cards everyone holds.
import { h, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor, cardName, SUITS } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';
import * as S from './rules.js';

const PASS_MS = QUICK ? 250 : 1200; // a player with no card that fits is on turn this long, then passes
const END_MS = QUICK ? 1000 : 3000; // how long the last card stays up
const GLYPHS = ['\u2660\uFE0E', '\u2665\uFE0E', '\u2666\uFE0E', '\u2663\uFE0E']; // spade, heart, diamond, club

export default function start(ctx) {
  const P = ctx.players;
  // The short game for the test page ends when a player is down to 7 cards. At a big table the deal is hardly more
  // than that, so there it ends 3 cards under the deal: the game always lasts longer than one card.
  const s = S.newGame(P.length, Math.random, QUICK ? Math.min(7, Math.floor(52 / P.length) - 3) : 0);
  const say = h('p', { class: 'status sv-say', role: 'status' });
  const table = h('div', { class: 'sv-table', role: 'img', 'aria-label': 'The table: a row for each suit, from the Ace to the King. The line above it says what is happening.' });
  const list = h('ol', { class: 'roster' });
  ctx.root.append(h('div', { class: 'sv' },
    h('section', {}, say, table, h('p', { class: 'fine', text: 'Each suit starts with its 7 and grows down to the Ace and up to the King. Play a card that fits. With no card that fits, you pass. The first to play every card wins.' })),
    h('section', {}, h('h2', { text: 'Cards left' }), list)));
  let note = '', timer = 0;
  const dealt = s.hands.map((hand) => hand.length), passes = Array(P.length).fill(0);

  const viewOf = (i) => ({ you: i, hand: s.hands[i], can: S.playable(s, i), turn: s.over ? null : s.turn, note });

  function place(card) {
    if (!S.onTable(s, card)) return h('span', { class: 'gap' });
    const el = face(card);
    if (card === s.last) el.classList.add('last');
    return el;
  }

  function update(text) {
    note = text;
    say.textContent = text;
    table.replaceChildren(...SUITS.map((_, suit) => h('div', { class: 'sv-row' },
      h('span', { class: 'suit', text: GLYPHS[suit] }), Array.from({ length: 13 }, (__, rank) => place(suit * 13 + rank)))));
    list.replaceChildren(...P.map((p, i) => {
      const now = !s.over && s.turn === i, n = s.hands[i].length;
      return rosterRow(p, { now, pts: n, tag: s.over ? (s.winner === i ? 'Wins' : '') : now ? (S.playable(s, i).length ? 'Turn' : 'Passes') : n === 1 ? 'One left' : '' });
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // Show the news. Then the game waits for the player on turn; one with no card that fits passes by itself
  // after a pause, so the table can read that they pass.
  function go(text) {
    clearTimeout(timer);
    if (s.over) {
      ctx.sound.play('win');
      update(text);
      timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, -s.hands[i].length])), // fewest cards first
        statsFor(P, (p, i) => ({ 'Cards left': s.hands[i].length, Played: dealt[i] - s.hands[i].length, Passes: passes[i] }))), END_MS);
      return;
    }
    const who = s.turn, name = P[who].name;
    if (S.playable(s, who).length) return update(`${text} ${name} plays.`);
    update(text);
    timer = setTimeout(() => { if (!S.pass(s, who)) return; passes[who]++; go(`${name} has no card that fits and passes.`); }, PASS_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    const res = S.play(s, who, msg.play);
    if (!res) return;
    const name = P[who].name, did = `${name} plays the ${cardName(msg.play)}`;
    if (!s.over) ctx.sound.play('tick');
    go(!s.over ? `${did}.${res.left === 1 ? ` ${name} has one card left!` : ''}`
      : res.left ? `${did} and is down to ${res.left} cards. This is a short game: the fewest cards win.` : `${did}, the last card, and wins.`);
  });

  update(`${P[s.turn].name} holds the ${cardName(S.OPENER)} and plays it first.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      const res = S.skip(s);
      if (!res) return;
      const name = P[res.who].name;
      if (res.card == null) passes[res.who]++;
      go(res.card == null ? `${name} is skipped and passes.` : `Nobody else can play, so the ${cardName(res.card)} is played for ${name}.`);
    },
    stop() { clearTimeout(timer); },
  };
}
