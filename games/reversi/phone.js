// Reversi on a phone: the board. The squares you may play on carry a dot; tap one.
import { h, token } from '../../kit/pieces.js';
import { grid, square } from '../../kit/board.js';

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const board = grid(8, 8, 'The board', { cls: 'bleed' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, board.el, tip);
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.cells)) return;
    const myTurn = v.turn === v.you;
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    say.textContent = myTurn ? 'Your turn. Tap a square with a dot.' : v.note;
    tip.textContent = `You have ${v.count[v.you]} pieces, ${P[1 - v.you]?.name ?? 'the other player'} has ${v.count[1 - v.you]}.`;
    board.paint((r, c) => {
      const i = r * 8 + c, cell = v.cells[i], can = v.can.includes(i);
      return {
        cls: [can && 'can', i === v.last && 'last'].filter(Boolean).join(' ') || null,
        kids: cell == null ? null : token(P[cell].token, P[cell].name),
        label: `${square(r, c)}: ${cell == null ? (can ? 'empty, you can play here' : 'empty') : cell === v.you ? 'your piece' : `${P[cell].name}'s piece`}`,
        tap: can ? () => ctx.send({ at: i }) : null,
      };
    });
  });

  return { stop() {} };
}
