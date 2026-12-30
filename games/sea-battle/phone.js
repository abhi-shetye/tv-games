// Sea Battle on a phone. First your own sea, to place the fleet. Then, on your turn, the other sea to shoot at;
// while the other player aims, your own sea, so you see the shots land.
import { h } from '../../kit/pieces.js';
import { grid, square } from '../../kit/board.js';
import { SIZE } from './rules.js';

const WORD = { '': 'not shot at', miss: 'a miss', hit: 'a hit', sunk: 'a sunk ship', ship: 'your ship' };

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Getting the fleets ready.' });
  const board = grid(SIZE, SIZE, 'The sea', { cls: 'bleed sb' });
  const tip = h('p', { class: 'fine' });
  const acts = h('div', { class: 'board-acts two' },
    h('button', { class: 'btn quiet', type: 'button', 'data-f': 'shuffle', text: 'Shuffle the ships', onclick: () => ctx.send({ shuffle: 1 }) }),
    h('button', { class: 'btn', type: 'button', 'data-f': 'ready', text: 'Ready', onclick: () => ctx.send({ ready: 1 }) }));
  ctx.root.append(say, acts, board.el, tip); // the buttons sit above the sea, so a small phone shows them without scrolling
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.mine) || !Array.isArray(v.theirs)) return;
    const rival = P[1 - v.you]?.name ?? 'the other player';
    const myTurn = v.turn === v.you, placing = v.phase === 'place' && !v.ready[v.you];
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    acts.hidden = !placing;
    const aim = myTurn || (v.over && v.left[1] === 0); // which sea is on the screen: theirs to aim at, else your own
    const marks = aim ? v.theirs : v.mine;
    say.textContent = placing ? 'This is your fleet. Shuffle until you like it, then press Ready.'
      : v.phase === 'place' ? `Your fleet is ready. Waiting for ${rival}.`
        : myTurn ? `Your turn. This is ${rival}'s sea: tap a square to shoot.` : v.note;
    tip.textContent = v.phase === 'place' ? 'Four ships: one of 4 squares, one of 3 and two of 2.'
      : `${aim ? `${rival}'s sea` : 'Your sea'}. A cross is a hit, a ring is a miss. Ships left: you ${v.left[0]}, ${rival} ${v.left[1]}.`;
    board.el.setAttribute('aria-label', aim ? `${rival}'s sea` : 'Your sea');
    board.paint((r, c) => {
      const i = r * SIZE + c, mark = marks[i];
      return {
        cls: [mark, v.last[aim ? 1 - v.you : v.you] === i ? 'last' : ''].join(' ').trim() || null,
        label: `${square(r, c)}: ${WORD[mark]}`,
        tap: myTurn && mark === '' ? () => ctx.send({ at: i }) : null,
      };
    });
  });

  return { stop() {} };
}
