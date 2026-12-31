// Chess on the TV: the board, the last move in words, and the two clocks. The players move on their phones.
import { rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable, grid, square } from '../../kit/board.js';
import { glyph, KIND, mmss } from './art.js';
import * as C from './rules.js';

const TIME_MS = (QUICK ? 20 : 300) * 1000; // each player's clock for the whole game

export default function start(ctx) {
  const P = ctx.players;
  const s = C.newGame();
  const board = grid(8, 8, 'The board. The line beside it says what is happening.', { tv: true });
  const ui = tvTable(ctx, 'chess', board.el, `${P[0].name} has the light pieces and ${P[1].name} the dark ones. Each has ${TIME_MS / 60000 >= 1 ? `${TIME_MS / 60000} minutes` : `${TIME_MS / 1000} seconds`} on the clock for the whole game.`);
  const clock = [TIME_MS, TIME_MS];
  let note = '', last = [], since = performance.now(), timer = 0;

  const left = (i) => Math.max(0, clock[i] - (!s.over && s.turn === i ? performance.now() - since : 0));

  function viewOf(i) {
    const mine = !s.over && s.turn === i ? C.legal(s) : [];
    return {
      cells: s.cells, you: i, turn: s.over ? null : s.turn, moves: mine.map(([from, m]) => [from, m.map((x) => x.to)]),
      check: mine.length > 0 && C.inCheck(s.cells, 'wb'[i]), last, note, clock: [left(0), left(1)],
    };
  }

  const clocks = () => ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !s.over && s.turn === i, tag: `${i ? 'Dark' : 'Light'}${!s.over && s.turn === i ? ' · Turn' : ''}`, pts: mmss(left(i)) })));

  function update(text) {
    note = text;
    ui.say.textContent = text;
    board.paint((r, c) => {
      const i = r * 8 + c;
      return { cls: [(r + c) % 2 ? 'dark' : '', last.includes(i) ? 'last' : ''].join(' ').trim() || null, kids: s.cells[i] && glyph(s.cells[i]) };
    });
    clocks();
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function finish(lead) {
    const { winner, why } = s.result, loser = winner == null ? null : P[1 - winner].name;
    const text = winner == null
      ? { stalemate: `${P[s.turn].name} has no move and is not in check: stalemate.`, material: 'Too few pieces are left to give mate.', fifty: 'Fifty moves each with no pawn moved and nothing taken.', repeat: 'The same position has come up three times.', time: 'Time is up, but a lone king cannot give mate.' }[why] + ' It is a draw.'
      : `${{ mate: 'Checkmate.', time: `${loser} is out of time.`, resign: `${loser} gives up.` }[why]} ${P[winner].name} wins.`;
    ctx.sound.play('win');
    update(`${lead}${text}`);
    timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, winner === i ? 1 : 0])), statsFor(P, (p, i) => ({
      Result: winner === i ? 'Won' : winner == null ? 'Draw' : 'Lost',
      'Pieces left': s.cells.filter((c) => c && c[0] === 'wb'[i]).length, 'Time left': mmss(left(i)),
    }))), 4000);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || s.over) return;
    if (msg.resign) { clock[s.turn] = left(s.turn); C.resign(s, who); return finish(''); }
    const spent = left(who);
    const res = C.move(s, who, msg.from, msg.to);
    if (!res) return;
    clock[who] = spent;
    since = performance.now();
    last = [msg.from, msg.to];
    ctx.sound.play(res.captured ? 'bump' : 'tick');
    const said = `${P[who].name}: ${res.castle ? 'castles' : `${KIND[res.kind]} ${res.captured ? `takes ${KIND[res.captured]} on` : 'to'} ${square(msg.to >> 3, msg.to & 7)}`}.${res.promo ? ' The pawn becomes a queen.' : ''} `;
    if (s.over) return finish(said);
    update(`${said}${res.check ? 'Check. ' : ''}${P[s.turn].name} moves.`);
  });

  const tick = setInterval(() => {
    if (s.over) return;
    if (left(s.turn) > 0) return clocks();
    clock[s.turn] = 0;
    C.flag(s, s.turn);
    finish('');
  }, 500);

  update(`${P[0].name} moves first.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    stop() { clearTimeout(timer); clearInterval(tick); },
  };
}
