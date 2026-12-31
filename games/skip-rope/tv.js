// Skip Rope on the TV: everyone in a row and one long rope that swings over them, quicker with every turn.
// Whoever is on the ground when it passes is out. The last one skipping takes the round.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, INK, WOOD, HOT } from '../../kit/stage.js';
import * as R from './rules.js';

const FIRST = QUICK ? 0.7 : R.FIRST, LIMIT = QUICK ? 8 : R.LIMIT; // seconds. QUICK: fast from the start, and short
const SWING = 2.2; // units from the rope's handles down to the floor, and as far again up over the heads
const HOP = 1.1; // units a jump lifts a piece

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null;

  const run = rounds(ctx, {
    label: 'A row of players and the rope that swings over them. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Jump when the rope comes down.',
    out: (id) => !!s && !s.row[seat(id)]?.alive,
    view: (id) => ({ alive: !!s?.row[seat(id)]?.alive }),
    begin() { s = R.newRound(P.length, FIRST, LIMIT); },
    step() {
      const { passed, caught } = R.step(s, STEP);
      if (passed) ctx.sound.play('tick');
      if (caught.length) {
        run.say.textContent = `The rope caught ${caught.length > 3 ? `${caught.length} players` : namesText(caught.map((who) => P[who].name))}.`;
        ctx.sound.play('out');
        caught.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      } else if (passed && s.turn === R.ODD_FROM - 1) run.say.textContent = 'Watch the rope. It changes pace now.';
      return R.over(s) ? R.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, gap = 13 / P.length;
      const r = Math.min(0.7, gap * 0.42) * u; // 16 in the row still get a piece a third of a unit across
      const floor = box.y + 6.9 * u, hy = floor - SWING * u, xl = box.x + 1.1 * u, xr = box.x + 14.9 * u;
      const d = Math.cos(s.a * Math.PI * 2) * SWING * u; // the rope's middle: at the feet as a turn starts and ends, overhead half way
      const rope = (front) => { // behind the row on its way up, in front of it on its way down
        const bend = Math.min(Math.abs(d), 0.9 * u);
        g.beginPath();
        g.moveTo(xl, hy);
        g.arcTo(xl, hy + d, xl + bend, hy + d, bend);
        g.arcTo(xr, hy + d, xr, hy, bend);
        g.lineTo(xr, hy);
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.globalAlpha = front ? 1 : 0.6;
        g.strokeStyle = INK; g.lineWidth = (front ? 0.2 : 0.14) * u; g.stroke();
        g.strokeStyle = HOT; g.lineWidth = (front ? 0.12 : 0.07) * u; g.stroke();
        g.globalAlpha = 1;
      };
      g.lineWidth = Math.max(1.5, u * 0.04);
      g.strokeStyle = INK;
      g.fillStyle = WOOD;
      for (const [x, y, bw, bh] of [[box.x + 0.6 * u, floor, 14.8 * u, 0.2 * u], [xl - 0.15 * u, hy - 0.3 * u, 0.3 * u, (SWING + 0.3) * u], [xr - 0.15 * u, hy - 0.3 * u, 0.3 * u, (SWING + 0.3) * u]]) {
        g.fillRect(x, y, bw, bh); // the floor board and the two posts that hold the rope
        g.strokeRect(x, y, bw, bh);
      }
      if (s.a < 0.5) rope(false);
      P.forEach((p, who) => {
        const x = box.x + (1.5 + (who + 0.5) * gap) * u;
        if (s.row[who].alive) drawToken(g, p, x, floor - r - R.lift(s, who) * HOP * u, r, p.away ? 0.5 : 1);
        else drawToken(g, p, x, floor + 0.3 * u + r * 1.15, r, 0.4); // out: under the floor board, where it can watch
      });
      if (s.a >= 0.5) rope(true);
    },
  });

  ctx.onInput((id, msg) => {
    if (s && msg && typeof msg === 'object' && msg.a === 1 && run.phase === 'play') R.jump(s, seat(id));
  });

  return { sync: run.sync, stop: run.stop };
}
