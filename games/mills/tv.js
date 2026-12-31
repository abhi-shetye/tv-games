// Mills on the TV: the board, the pieces on it and in hand, and whose turn it is. The players move on their phones.
import { rosterRow, QUICK } from '../../kit/pieces.js';
import { tvTable } from '../../kit/board.js';
import { statsFor } from '../../kit/rules.js';
import { board as sheet } from './art.js';
import * as M from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const s = M.newGame(QUICK ? { pieces: 4, limit: 24 } : {});
  const board = sheet('The board. The line beside it says what is happening.', true);
  const ui = tvTable(ctx, 'mil', board.el, 'Three of your pieces in a line make a mill, and a mill takes one piece from the other player. A piece in a mill is safe while they have others. With three pieces left you may fly to any free point. Down to two pieces, or unable to move, and you lose. The number by a name counts the pieces on the board.');
  let note = '', last = [], timer = 0;
  const mills = [0, 0]; // mills made, for the results screen

  const name = (i) => P[i].name;
  const viewOf = (i) => ({
    cells: s.cells, hand: s.hand, you: i, turn: s.over ? null : s.turn, last, mill: s.mill, note,
    ...(s.turn === i ? M.options(s) : { need: null, at: [], moves: [], fly: false }),
  });

  function update(text) {
    const on = M.count(s.cells);
    note = text;
    ui.say.textContent = text;
    board.paint({ cells: s.cells, last, mill: s.mill }, P);
    ui.list.replaceChildren(...P.map((p, i) => {
      const now = !s.over && s.turn === i;
      return rosterRow(p, { now, tag: [now && 'Turn', s.hand[i] ? `${s.hand[i]} in hand` : on[i] === 3 && 'May fly'].filter(Boolean).join(' · '), pts: on[i] });
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function turnText() {
    const o = M.options(s), who = name(s.turn);
    return o.need === 'take' ? `${who} has a mill and takes a piece.` : o.need === 'place' ? `${who} places a piece.`
      : o.fly ? `${who} has three pieces left and may fly to any free point.` : `${who} moves a piece.`;
  }

  // Say whose turn it is now, or how the game ended.
  function after(lead) {
    if (!s.over) return update(`${lead}${turnText()}`);
    const draw = s.winner == null, won = draw ? '' : name(s.winner), lost = draw ? '' : name(1 - s.winner);
    ctx.sound.play('win');
    update(lead + {
      few: `${lost} is down to two pieces. ${won} wins.`,
      stuck: `${lost} cannot move. ${won} wins.`,
      quiet: `${s.quietLimit} moves without a mill. It is a draw.`,
      limit: `That was ${s.limit} moves. ${draw ? 'It is a draw.' : `${won} has more pieces on the board and wins.`}`,
    }[s.why]);
    timer = setTimeout(() => ctx.end(draw ? [P.map((p) => p.id)] : [[P[s.winner].id], [P[1 - s.winner].id]], statsFor(P, (p, i) => ({
      Result: s.winner === i ? 'Won' : s.winner == null ? 'Draw' : 'Lost',
      'Pieces left': M.count(s.cells)[i] + s.hand[i], Mills: mills[i],
    }))), 3000);
  }

  ctx.onInput((id, msg) => {
    if (!msg || typeof msg !== 'object') return;
    const who = P.findIndex((p) => p.id === id);
    if (s.take) {
      if (!M.take(s, who, msg.at)) return;
      last = [...last, msg.at]; // the move that made the mill, and the point that is now empty
      ctx.sound.play('bump');
      return after(`${name(who)} takes a piece. `);
    }
    const slid = msg.from != null;
    const res = slid ? M.move(s, who, msg.from, msg.to) : M.place(s, who, msg.at);
    if (!res) return;
    if (res.mill) mills[who]++;
    last = slid ? [msg.from, msg.to] : [msg.at];
    ctx.sound.play(res.mill ? 'pickup' : 'tick');
    after('');
  });

  update(turnText());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!s.over) { M.pass(s); after(''); } },
    stop() { clearTimeout(timer); },
  };
}
