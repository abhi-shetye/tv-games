// Memory Match on the TV: the cards on the table and the pairs everyone has. Players turn cards on their phones.
import { h, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { face } from '../../kit/cards.js';
import * as M from './rules.js';

const LOOK_MS = QUICK ? 500 : 1800; // how long two cards that do not match stay face up

export default function start(ctx) {
  const P = ctx.players;
  const pairs = QUICK ? 4 : P.length <= 3 ? 12 : 18;
  const s = M.newGame(P.length, pairs);
  const table = h('div', { class: 'mm-grid', role: 'img', 'aria-label': 'The cards on the table. The line beside them says what is happening.', style: `--cols:${pairs > 12 ? 9 : pairs > 4 ? 6 : 4}` });
  const ui = tvTable(ctx, 'mm', table, 'Turn over two cards. A pair is yours, and you go again. The numbers on the backs are the same on your phone.');
  let note = '', timer = 0;
  const misses = Array(P.length).fill(0), best = Array(P.length).fill(0);
  let run = 0; // pairs in a row this turn

  // A phone sees the face of a card only while it is face up.
  const viewOf = () => ({ n: s.cards.length, open: s.open.map((i) => [i, s.cards[i]]), gone: s.owner.map((o) => o != null), turn: s.over ? null : P[s.turn].id, score: s.score, note });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    table.replaceChildren(...s.cards.map((card, i) => (s.owner[i] != null ? h('span', { class: 'card none' })
      : s.open.includes(i) ? face(card) : h('span', { class: 'card back num', text: String(i + 1) }))));
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !s.over && s.turn === i, tag: !s.over && s.turn === i ? 'Turn' : '', pts: s.score[i] })));
    ctx.broadcast(viewOf());
  }

  const turnText = () => `${P[s.turn].name} turns over two cards.`;

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    const res = msg && typeof msg === 'object' ? M.flip(s, who, msg.at) : null;
    if (!res) return;
    ctx.sound.play(res.match ? 'pickup' : 'tick');
    if (!res.second) return update(`${P[who].name} turns over card ${msg.at + 1}.`);
    if (res.match) best[who] = Math.max(best[who], ++run);
    else { misses[who]++; run = 0; }
    if (s.over) {
      update(`${P[who].name} takes the last pair.`);
      timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, s.score[i]])),
        statsFor(P, (p, i) => ({ Pairs: s.score[i], 'Best run': best[i], Misses: misses[i] }))), 3000);
    } else if (res.match) {
      update(`A pair for ${P[who].name}, who goes again.`);
    } else {
      update(`No pair for ${P[who].name}.`);
      timer = setTimeout(() => { M.turnBack(s); update(turnText()); }, LOOK_MS);
    }
  });

  update(turnText());
  return {
    sync(id) { ctx.send(id, viewOf()); },
    skip() { if (!s.over) { clearTimeout(timer); M.pass(s); run = 0; update(turnText()); } },
    stop() { clearTimeout(timer); },
  };
}
