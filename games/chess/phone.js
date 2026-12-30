// Chess on a phone: the board, seen from your side, and the two clocks. Tap a piece, then where it goes.
import { h } from '../../kit/pieces.js';
import { moveBoard } from '../../kit/board.js';
import { glyph, KIND, mmss } from './art.js';

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const board = moveBoard('The board, seen from your side', (from, to) => ctx.send({ from, to }));
  const tip = h('p', { class: 'fine' });
  const quit = h('details', { class: 'more', 'data-k': 'quit' }, h('summary', { text: 'Give up' }),
    h('button', { class: 'btn quiet', type: 'button', text: 'Resign the game', onclick: () => ctx.send({ resign: 1 }) }));
  ctx.root.append(say, board.el, tip, quit);
  let view = null, got = 0, mine = false;

  // The phone counts the running clock down by itself between two messages from the TV.
  function showClock() {
    if (!view) return;
    const rival = P[1 - view.you]?.name ?? 'the other player';
    const left = (i) => view.clock[i] - (view.turn === i ? performance.now() - got : 0);
    tip.textContent = `You have the ${view.you ? 'dark' : 'light'} pieces. Time left: you ${mmss(left(view.you))}, ${rival} ${mmss(left(1 - view.you))}.`;
  }
  const tick = setInterval(showClock, 500);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.cells) || !Array.isArray(v.clock)) return;
    view = v;
    got = performance.now();
    const myTurn = v.turn === v.you, rival = P[1 - v.you]?.name ?? 'the other player';
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    say.textContent = !myTurn ? v.note : v.check ? 'Check. Your king is attacked: move out of it.' : 'Your turn. Tap a piece with a ring, then the square to move to.';
    quit.hidden = v.turn == null;
    board.paint({
      flip: v.you === 1, moves: v.moves, last: v.last,
      piece: (i) => v.cells[i] && { kids: glyph(v.cells[i]), name: `${v.cells[i][0] === 'wb'[v.you] ? 'your' : `${rival}'s`} ${KIND[v.cells[i][1]]}` },
    });
    showClock();
  });

  return { stop() { clearInterval(tick); } };
}
