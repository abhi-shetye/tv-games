// Tic Tac Toe on a phone: the board. Tap an empty square when it is your turn.
import { h } from '../../kit/pieces.js';
import { grid } from '../../kit/board.js';

const MARK = ['X', 'O'];

export default function start(ctx) {
  const rival = ctx.players.find((p) => p.id !== ctx.me.id)?.name ?? 'The other player';
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const board = grid(3, 3, 'The board', { cls: 'ttt' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, board.el, tip);
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.cells)) return;
    const myTurn = v.turn === v.you;
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    say.textContent = myTurn ? `Your turn. Tap a square to place your ${MARK[v.you]}.` : v.note;
    tip.textContent = `You are ${MARK[v.you]}. Round ${v.round} of ${v.of}. Rounds won: you ${v.wins[v.you]}, ${rival} ${v.wins[1 - v.you]}.`;
    board.paint((r, c) => {
      const i = r * 3 + c, cell = v.cells[i];
      return {
        cls: v.line?.includes(i) ? 'last' : null, kids: MARK[cell],
        label: `Row ${r + 1}, column ${c + 1}: ${cell == null ? 'empty' : MARK[cell]}`,
        tap: myTurn && cell == null ? () => ctx.send({ at: i }) : null,
      };
    });
  });

  return { stop() {} };
}
