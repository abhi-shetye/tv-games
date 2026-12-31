// Tic Tac Toe on the TV: the board and the rounds won. The players tap squares on their phones.
import { rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable, grid } from '../../kit/board.js';
import * as T from './rules.js';

const MARK = ['X', 'O'];
const PAUSE_MS = 2500; // how long a finished round stays up

export default function start(ctx) {
  const P = ctx.players;
  const m = T.newMatch(QUICK ? 1 : 5);
  const board = grid(3, 3, 'The board. The line beside it says what is happening.', { tv: true });
  const ui = tvTable(ctx, 'ttt', board.el, 'Three in a row wins the round. The match is the best of five rounds, and the players take turns to open.');
  let line = null, note = '', timer = 0, over = false, drawn = 0;

  const viewOf = (i) => ({ cells: m.cells, turn: m.done ? null : m.turn, you: i, wins: m.wins, round: m.round, of: m.rounds, line, note });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    board.paint((r, c) => ({ cls: line?.includes(r * 3 + c) ? 'last' : null, kids: MARK[m.cells[r * 3 + c]] }));
    ui.list.replaceChildren(...P.map((p, i) => {
      const now = !m.done && m.turn === i;
      return rosterRow(p, { now, tag: `${MARK[i]}${now ? ' · Turn' : ''}`, pts: m.wins[i] });
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  const turnText = () => `Round ${m.round} of ${m.rounds}. ${P[m.turn].name} places an ${MARK[m.turn]}.`;

  function roundEnd(text) {
    ctx.sound.play(line ? 'win' : 'tick');
    if (!line) drawn++;
    update(text);
    timer = setTimeout(() => {
      if (T.matchOver(m)) { over = true; return ctx.end(rankBy(P.map((p, i) => [p.id, m.wins[i]])), statsFor(P, (p, i) => ({ Wins: m.wins[i], Drawn: drawn }))); }
      T.nextRound(m);
      line = null;
      update(turnText());
    }, PAUSE_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    const res = msg && typeof msg === 'object' ? T.play(m, who, msg.at) : null;
    if (!res) return;
    if (res.line) { line = res.line; return roundEnd(`${P[who].name} has three in a row and takes round ${m.round}.`); }
    if (res.draw) return roundEnd(`Round ${m.round} is a draw.`);
    ctx.sound.play('tick');
    update(turnText());
  });

  update(turnText());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!over && !m.done) { m.turn = 1 - m.turn; update(turnText()); } },
    stop() { clearTimeout(timer); },
  };
}
