// Bomb Maze on the TV: the grid of pillars and crates. The last player standing takes the round.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, PRINT, WOOD, VERMILION, SHADOW } from '../../kit/stage.js';
import { matesOf } from '../../kit/teams.js';
import * as B from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const LIMIT = P.length > 4 ? 150 : 120; // seconds: after this the players still standing share the round. The big grid takes longer to cross
  const sides = ctx.sides; // null: everyone for themselves. In teams a blast still takes out a team-mate
  let s = null, deaths = [];

  const run = rounds(ctx, {
    label: 'The grid of pillars and crates. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Break the crates, and keep out of every blast, your own too.',
    out: (id) => !!s && !s.players[P.findIndex((p) => p.id === id)].alive,
    view: (id) => {
      const who = P.findIndex((p) => p.id === id), me = s?.players[who];
      return { alive: !!me?.alive, max: me?.max ?? 1, range: me?.range ?? 2, ...(sides && { side: sides[who], mates: matesOf(P, sides, who) }) };
    },
    begin() { s = B.newRound(P.length, Math.random, sides); deaths = []; },
    step(t) {
      P.forEach((p, who) => { if (p.away) B.walk(s, who, -1); }); // a phone that dropped out stands still
      const { died, boom, got } = B.step(s, STEP);
      if (boom) ctx.sound.play('burst');
      if (got.length) { ctx.sound.play('pickup'); got.forEach((who) => run.tell(P[who].id, { buzz: 40 })); }
      if (died.length) {
        deaths.push(died.map((who) => P[who].id));
        run.say.textContent = `${died.map((who) => P[who].name).join(' and ')} ${died.length > 1 ? 'are' : 'is'} out.`;
        ctx.sound.play('out');
        died.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      if (sides) return B.teamRound(s.players, sides, t >= LIMIT)?.map((group) => group.map((who) => P[who].id)) ?? null; // one team is left, or the limit: the team with more standing
      const up = P.filter((_, who) => s.players[who].alive).map((p) => p.id);
      if (up.length > 1 && t < LIMIT) return null;
      return [...(up.length ? [up] : []), ...[...deaths].reverse()];
    },
    draw(g, w, hgt) {
      if (!s) return;
      const COLS = s.cols, ROWS = s.rows, box = inside(w, hgt, COLS / ROWS), u = box.w / COLS;
      const X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      g.fillStyle = SHADOW; g.fillRect(box.x + u * 0.08, box.y + u * 0.1, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(box.x, box.y, box.w, box.h);
      g.lineWidth = Math.max(1.5, u * 0.04);
      g.lineJoin = 'round';
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const cell = s.cells[y * COLS + x], find = s.finds.get(y * COLS + x);
        if (cell === B.PILLAR) { // an ink block: nothing gets through
          g.fillStyle = INK; g.fillRect(X(x) + u * 0.04, Y(y) + u * 0.04, u * 0.92, u * 0.92);
        } else if (cell === B.CRATE) { // a wooden crate with two slats
          g.fillStyle = WOOD; g.strokeStyle = INK;
          g.fillRect(X(x) + u * 0.08, Y(y) + u * 0.08, u * 0.84, u * 0.84); g.strokeRect(X(x) + u * 0.08, Y(y) + u * 0.08, u * 0.84, u * 0.84);
          g.beginPath(); g.moveTo(X(x) + u * 0.08, Y(y) + u * 0.36); g.lineTo(X(x) + u * 0.92, Y(y) + u * 0.36); g.moveTo(X(x) + u * 0.08, Y(y) + u * 0.64); g.lineTo(X(x) + u * 0.92, Y(y) + u * 0.64); g.stroke();
        } else if ((x + y) % 2) { g.fillStyle = PRINT; g.globalAlpha = 0.45; g.fillRect(X(x), Y(y), u, u); g.globalAlpha = 1; }
        if (!find) continue;
        const cx = X(x + 0.5), cy = Y(y + 0.5); // a find: a pale disc with an ink sign. Two dots: one more bomb. A cross: a longer blast.
        g.fillStyle = CREAM; g.strokeStyle = INK;
        g.beginPath(); g.arc(cx, cy, u * 0.34, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = INK;
        if (find === 'more') for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * u * 0.13, cy, u * 0.09, 0, Math.PI * 2); g.fill(); }
        else { g.fillRect(cx - u * 0.24, cy - u * 0.05, u * 0.48, u * 0.1); g.fillRect(cx - u * 0.05, cy - u * 0.24, u * 0.1, u * 0.48); }
      }
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.06); g.strokeRect(box.x, box.y, box.w, box.h);
      for (const b of s.bombs) { // an ink ball that swells as the fuse runs down, with a vermilion spark
        const cx = X(b.x + 0.5), cy = Y(b.y + 0.5), r = u * (0.26 + 0.05 * Math.sin(s.t * (b.fuse < 0.8 ? 26 : 10)));
        g.fillStyle = INK; g.beginPath(); g.arc(cx, cy + u * 0.04, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = VERMILION; g.beginPath(); g.arc(cx + r * 0.6, cy - r * 0.75, u * 0.08, 0, Math.PI * 2); g.fill();
      }
      for (const blast of s.blasts) for (const i of blast.cells) { // vermilion with a pale core: this square is deadly
        const x = i % COLS, y = Math.floor(i / COLS);
        g.fillStyle = VERMILION; g.fillRect(X(x) + u * 0.05, Y(y) + u * 0.05, u * 0.9, u * 0.9);
        g.fillStyle = CREAM; g.fillRect(X(x) + u * 0.3, Y(y) + u * 0.3, u * 0.4, u * 0.4);
      }
      s.players.forEach((p, who) => {
        if (!p.alive) return;
        const at = [X(p.px + 0.5), Y(p.py + 0.5), u * 0.4, P[who].away ? 0.5 : 1];
        if (sides) drawBand(g, sides[who], ...at);
        drawToken(g, P[who], ...at);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if ('d' in msg) B.walk(s, who, msg.d);
    if (msg.bomb && run.phase === 'play' && B.drop(s, who)) ctx.sound.play('tick');
  });

  return { sync: run.sync, stop: run.stop };
}
