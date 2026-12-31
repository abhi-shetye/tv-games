// Four in a Row on the TV: the rack and whose turn it is. The players pick a column on their phones.
import { token, rosterRow } from '../../kit/pieces.js';
import { tvTable, grid } from '../../kit/board.js';
import { statsFor } from '../../kit/rules.js';
import * as F from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const s = F.newGame();
  const board = grid(F.ROWS, F.COLS, 'The rack. The line beside it says what is happening.', { tv: true });
  const ui = tvTable(ctx, 'fr', board.el, 'Drop a piece into a column. Four in a line wins: across, up and down, or on a slant.');
  let note = '', timer = 0, last = -1;

  const viewOf = (i) => ({ cells: s.cells, turn: s.over ? null : s.turn, you: i, line: s.line, last, note });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    board.paint((r, c) => {
      const i = r * F.COLS + c, v = s.cells[i];
      return { cls: s.line?.includes(i) || (!s.line && i === last) ? 'last' : null, kids: v == null ? null : token(P[v].token, P[v].name) };
    });
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !s.over && s.turn === i, tag: !s.over && s.turn === i ? 'Turn' : '' })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  const turnText = () => `${P[s.turn].name} drops a piece.`;

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    const at = msg && typeof msg === 'object' ? F.drop(s, who, msg.col) : null;
    if (!at) return;
    last = at.r * F.COLS + at.c;
    if (!s.over) { ctx.sound.play('tick'); return update(turnText()); }
    ctx.sound.play(s.line ? 'win' : 'tick');
    update(s.line ? `${P[who].name} has four in a row and wins.` : 'The rack is full. It is a draw.');
    timer = setTimeout(() => ctx.end(s.line ? [[P[who].id], [P[1 - who].id]] : [P.map((p) => p.id)], statsFor(P, (p, i) => ({
      Result: s.winner === i ? 'Won' : s.winner == null ? 'Draw' : 'Lost',
      Pieces: s.cells.filter((v) => v === i).length,
    }))), 3000);
  });

  update(turnText());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!s.over) { s.turn = 1 - s.turn; update(turnText()); } },
    stop() { clearTimeout(timer); },
  };
}
