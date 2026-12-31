// Mills on a phone: the board, with the points you may tap as buttons. Place a piece on a free point. Later tap a
// piece with a ring to pick it up, then a point with a dot; tap the piece again to put it down. After a mill, tap
// the piece to take.
import { h } from '../../kit/pieces.js';
import { square } from '../../kit/board.js';
import { board as sheet } from './art.js';
import { POINTS, count } from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const board = sheet('The board', false);
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, board.el, tip);
  let mine = false, sel = null, cur = null;

  // Drawn again for every view from the TV, and when you pick a piece up or put it down.
  function paint() {
    const v = cur, me = v.you, rival = P[1 - me]?.name ?? 'The other player';
    const from = new Map(v.moves), on = count(v.cells);
    if (!from.has(sel)) sel = from.size === 1 ? v.moves[0][0] : null; // only one piece can move: it is picked up for you
    const stock = (who) => `${on[who]} on the board${v.hand[who] ? `, ${v.hand[who]} in hand` : ''}`;
    say.textContent = v.turn !== me ? v.note
      : v.need === 'take' ? 'You have a mill. Tap a piece with a ring to take it.'
        : v.need === 'place' ? 'Your turn. Tap a free point to place a piece.'
          : sel != null ? (from.size > 1 ? 'Now tap a point with a dot to move there.' : 'Your turn. Tap a point with a dot to move your piece.')
            : v.fly ? 'Your turn. You may fly: tap a piece, then any free point.' : 'Your turn. Tap one of your pieces with a ring.';
    tip.textContent = sel != null && from.size > 1 ? 'Tap the piece again to put it down.' : `You: ${stock(me)}. ${rival}: ${stock(1 - me)}.`;
    board.paint(v, P, (i) => {
      const who = v.cells[i], [c, r] = POINTS[i];
      // While a piece is picked up, only it and the points it can reach are live: put it down to pick another.
      const target = sel != null && from.get(sel).includes(i), can = v.at.includes(i), pick = sel == null && from.has(i);
      return {
        cls: [i === sel ? 'sel' : pick ? 'pick' : '', target || can ? 'can' : ''].join(' ').trim(),
        label: `${square(r, c, 7)}: ${who == null ? 'free' : who === me ? 'your piece' : `${rival}'s piece`}${
          target ? '. You can move here' : can ? (v.need === 'take' ? '. You can take it' : '. You can place a piece here') : i === sel ? '. Picked up' : pick ? '. Can move' : ''}`,
        tap: target ? () => { const f = sel; sel = null; ctx.send({ from: f, to: i }); }
          : can ? () => ctx.send({ at: i })
            : pick ? () => { sel = i; paint(); }
              : i === sel && from.size > 1 ? () => { sel = null; paint(); } : null,
      };
    });
  }

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.cells) || !Array.isArray(v.moves) || !Array.isArray(v.at)) return;
    if (v.turn === v.you && !mine) ctx.buzz(60);
    mine = v.turn === v.you;
    cur = v;
    paint();
  });

  return { stop() {} };
}
