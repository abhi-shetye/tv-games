// Checkers on a phone: the board, seen from your side. Tap one of your pieces with a ring, then where it goes.
import { h } from '../../kit/pieces.js';
import { moveBoard } from '../../kit/board.js';
import { piece } from './art.js';

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const board = moveBoard('The board, seen from your side', (from, to) => ctx.send({ from, to }));
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, board.el, tip);
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.cells)) return;
    const myTurn = v.turn === v.you, rival = P[1 - v.you]?.name ?? 'the other player';
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    say.textContent = !myTurn ? v.note : v.chain ? 'Jump again with the same piece.' : v.must ? 'Your turn. You can take a piece, so you must.' : 'Your turn. Tap a piece with a ring, then the square to move to.';
    tip.textContent = `You have ${v.count[v.you]} pieces, ${rival} has ${v.count[1 - v.you]}.`;
    board.paint({
      flip: v.you === 1, moves: v.moves, last: v.last,
      piece: (i) => v.cells[i] && { kids: piece(P, v.cells[i]), name: `${v.cells[i][0] === v.you ? 'your' : `${rival}'s`} ${v.cells[i][1] ? 'king' : 'piece'}` },
    });
  });

  return { stop() {} };
}
