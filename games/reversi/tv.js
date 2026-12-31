// Reversi on the TV: the board and the count of pieces. The players tap squares on their phones.
import { token, rosterRow } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable, grid } from '../../kit/board.js';
import * as R from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const s = R.newGame();
  const board = grid(8, 8, 'The board. The line beside it says what is happening.', { tv: true });
  const ui = tvTable(ctx, 'rv', board.el, 'Place a piece so that a line of the other player\'s pieces is trapped between two of yours. They turn into yours. Whoever has more pieces at the end wins.');
  let note = '', last = -1, timer = 0;
  const flipped = [0, 0]; // pieces each player has turned over

  const viewOf = (i) => ({ cells: s.cells, turn: s.over ? null : s.turn, you: i, can: !s.over && s.turn === i ? R.moves(s.cells, i) : [], last, note, count: R.count(s.cells) });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    const n = R.count(s.cells);
    board.paint((r, c) => {
      const i = r * 8 + c, v = s.cells[i];
      return { cls: i === last ? 'last' : null, kids: v == null ? null : token(P[v].token, P[v].name) };
    });
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !s.over && s.turn === i, tag: !s.over && s.turn === i ? 'Turn' : '', pts: n[i] })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  const turnText = () => `${P[s.turn].name} places a piece.`;

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    const res = msg && typeof msg === 'object' ? R.play(s, who, msg.at) : null;
    if (!res) return;
    last = msg.at;
    flipped[who] += res.flipped.length;
    ctx.sound.play('tick');
    if (!s.over) return update(res.passed ? `${P[1 - who].name} has no move. ${P[who].name} places another piece.` : turnText());
    const n = R.count(s.cells);
    ctx.sound.play('win');
    update(n[0] === n[1] ? `No moves are left. It is a draw, ${n[0]} each.` : `No moves are left. ${P[n[0] > n[1] ? 0 : 1].name} wins ${Math.max(...n)} to ${Math.min(...n)}.`);
    timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, n[i]])),
      statsFor(P, (p, i) => ({ Pieces: n[i], Corners: [0, 7, 56, 63].filter((k) => s.cells[k] === i).length, Flipped: flipped[i] }))), 3500);
  });

  update(turnText());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!s.over && R.moves(s.cells, 1 - s.turn).length) { s.turn = 1 - s.turn; update(turnText()); } },
    stop() { clearTimeout(timer); },
  };
}
