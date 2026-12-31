// Checkers on the TV: the board and the count of pieces. The players move on their phones.
import { rosterRow } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable, grid } from '../../kit/board.js';
import { piece } from './art.js';
import * as K from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const s = K.newGame();
  const board = grid(8, 8, 'The board. The line beside it says what is happening.', { tv: true });
  const ui = tvTable(ctx, 'ck', board.el, 'Move one square on a slant, forward. Jump over a piece to take it: if you can jump, you must. A piece that reaches the far side becomes a king and may also move backward.');
  let note = '', last = [], timer = 0;

  const cells = () => s.cells.map((p) => p && [p.who, p.king ? 1 : 0]);
  function viewOf(i) {
    const mine = !s.over && s.turn === i ? K.moves(s) : [];
    return {
      cells: cells(), you: i, turn: s.over ? null : s.turn, moves: mine.map(([from, m]) => [from, m.map((x) => x.to)]),
      must: mine.some(([, m]) => m[0].over != null), chain: s.chain != null, last, note, count: K.count(s),
    };
  }

  function update(text) {
    note = text;
    ui.say.textContent = text;
    const now = cells(), n = K.count(s);
    board.paint((r, c) => {
      const i = r * 8 + c;
      return { cls: [K.dark(i) ? 'dark' : '', last.includes(i) ? 'last' : ''].join(' ').trim() || null, kids: piece(P, now[i]) };
    });
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !s.over && s.turn === i, tag: !s.over && s.turn === i ? 'Turn' : '', pts: n[i] })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function after(lead) {
    if (!s.over) return update(`${lead}${P[s.turn].name} moves.`);
    ctx.sound.play('win');
    update(s.winner == null ? `${lead}Nobody has taken a piece for ${K.QUIET_LIMIT / 2} turns each. It is a draw.` : `${lead}${P[1 - s.winner].name} has no move left. ${P[s.winner].name} wins.`);
    timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, s.winner === i ? 1 : 0])), statsFor(P, (p, i) => ({
      Result: s.winner === i ? 'Won' : s.winner == null ? 'Draw' : 'Lost',
      'Pieces left': K.count(s)[i], Kings: s.cells.filter((c) => c && c.who === i && c.king).length,
    }))), 3500);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    const res = msg && typeof msg === 'object' ? K.move(s, who, msg.from, msg.to) : null;
    if (!res) return;
    last = [msg.from, msg.to];
    ctx.sound.play(res.captured ? 'bump' : 'tick');
    const name = P[who].name;
    if (res.again) return update(`${name} takes a piece and jumps again.`);
    after(`${res.captured ? `${name} takes a piece. ` : ''}${res.crowned ? `${name} has a king. ` : ''}`);
  });

  update(`${P[0].name} moves first.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!s.over) { K.pass(s); after(''); } },
    stop() { clearTimeout(timer); },
  };
}
