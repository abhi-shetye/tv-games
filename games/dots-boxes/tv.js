// Dots and Boxes on the TV: the sheet and the boxes everyone has. Players draw lines on their phones.
import { h, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { sheet } from './art.js';
import * as D from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const s = D.newGame(P.length, QUICK ? 2 : P.length <= 2 ? 4 : 5);
  const paper = h('div', { class: 'db', role: 'img', 'aria-label': 'The sheet of dots. The line beside it says what is happening.' });
  const ui = tvTable(ctx, 'dots', paper, 'Draw one line between two dots. Close a box and it is yours, and you draw again. Most boxes wins.');
  let note = '', last = null, timer = 0;

  const viewOf = (i) => ({ n: s.n, h: s.h, v: s.v, boxes: s.boxes, last, turn: s.over ? null : s.turn, you: i, score: s.score, note });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    paper.replaceChildren(sheet(viewOf(0), P));
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !s.over && s.turn === i, tag: !s.over && s.turn === i ? 'Turn' : '', pts: s.score[i] })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  const turnText = () => `${P[s.turn].name} draws a line.`;

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    const res = msg && typeof msg === 'object' ? D.draw(s, who, msg.k, msg.i) : null;
    if (!res) return;
    last = [msg.k, msg.i];
    ctx.sound.play(res.made ? 'pickup' : 'tick');
    if (!s.over) return update(res.made ? `${P[who].name} closes ${res.made === 2 ? 'two boxes' : 'a box'} and draws again.` : turnText());
    const best = Math.max(...s.score), top = P.filter((p, i) => s.score[i] === best);
    update(top.length > 1 ? `Every box is closed. It is a tie on ${best}.` : `Every box is closed. ${top[0].name} wins with ${best}.`);
    timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, s.score[i]])),
      statsFor(P, (p, i) => ({ Boxes: s.score[i], 'Lines drawn': [...s.h, ...s.v].filter((who) => who === i).length }))), 3500);
  });

  update(turnText());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!s.over) { D.pass(s); update(turnText()); } },
    stop() { clearTimeout(timer); },
  };
}
