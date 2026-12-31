// Snake Arena on the TV (and, through play(), Light Trails): the board, the rounds and the drawing.
import { QUICK, tokenInfo } from '../../kit/pieces.js';
import { rounds, groupsBy, inside, drawToken, drawBand, CREAM, INK, PRINT, SHADOW } from '../../kit/stage.js';
import { matesOf } from '../../kit/teams.js';
import * as S from './rules.js';

const LIMIT = 90; // seconds: a round never lasts longer; the longest snake still alive takes it

// mode: { trails, cols, rows, rounds, go, label, wait(t) -> seconds between ticks, food(players) }
export function play(ctx, mode) {
  const P = ctx.players, hex = P.map((p) => tokenInfo(p.token).hex);
  const sides = ctx.sides; // null: everyone for themselves. In teams every wall and snake still kills, a team-mate's too
  let s = null, owed = 0, last = 0, deaths = [];

  const run = rounds(ctx, {
    label: mode.label,
    rounds: QUICK ? 1 : mode.rounds,
    go: mode.go,
    out: (id) => !!s && !s.snakes[P.findIndex((p) => p.id === id)].alive,
    view: (id) => {
      const who = P.findIndex((p) => p.id === id), me = s?.snakes[who];
      return { alive: !!me?.alive, len: me?.cells.length ?? 0, ...(sides && { side: sides[who], mates: matesOf(P, sides, who) }) };
    },
    begin() {
      s = S.newRound(P.length, mode.cols, mode.rows, { trails: mode.trails, food: mode.food?.(P.length) ?? 0 });
      owed = 0;
      last = 0;
      deaths = [];
    },
    step(t) {
      owed += t - last;
      last = t;
      const wait = mode.wait(t);
      while (owed >= wait) {
        owed -= wait;
        const { died, ate } = S.tick(s);
        if (ate.length) { ctx.sound.play('pickup'); ate.forEach((who) => run.tell(P[who].id, { buzz: 30 })); }
        if (died.length) {
          deaths.push(died.map((who) => P[who].id));
          run.say.textContent = `${died.map((who) => P[who].name).join(' and ')} ${died.length > 1 ? 'are' : 'is'} out.`;
          ctx.sound.play('out');
          died.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
          run.paintHud();
        }
        if (sides) { // the round is over when one team is left, or at the limit for the team with more snakes
          const order = S.teamRound(s.snakes, sides, t >= LIMIT);
          if (!order) continue;
          return order.map((group) => group.map((who) => P[who].id));
        }
        const up = s.snakes.map((snake, who) => ({ id: P[who].id, len: snake.cells.length, alive: snake.alive })).filter((x) => x.alive);
        if (up.length > 1 && t < LIMIT) continue;
        return [...groupsBy(up, (x) => -x.len), ...[...deaths].reverse()]; // still alive (longest first), then the others, last out first
      }
      return null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const box = inside(w, hgt, s.cols / s.rows), c = box.w / s.cols;
      const mid = (x, y) => [box.x + (x + 0.5) * c, box.y + (y + 0.5) * c];
      g.lineJoin = 'round';
      g.lineCap = 'round';
      if (mode.trails) { // a chalk frame on the felt
        g.strokeStyle = CREAM; g.lineWidth = Math.max(2, c * 0.2); g.strokeRect(box.x, box.y, box.w, box.h);
      } else { // a sheet of squared paper
        g.fillStyle = SHADOW; g.fillRect(box.x + c * 0.15, box.y + c * 0.2, box.w, box.h);
        g.fillStyle = CREAM; g.fillRect(box.x, box.y, box.w, box.h);
        g.fillStyle = PRINT;
        for (let y = 0; y < s.rows; y++) for (let x = y % 2; x < s.cols; x += 2) g.fillRect(box.x + x * c, box.y + y * c, c, c);
        g.strokeStyle = INK; g.lineWidth = Math.max(2, c * 0.12); g.strokeRect(box.x, box.y, box.w, box.h);
        g.fillStyle = INK; // food: an ink seed
        for (const [x, y] of s.food) { const [px, py] = mid(x, y); g.beginPath(); g.ellipse(px, py, c * 0.24, c * 0.34, Math.PI / 5, 0, Math.PI * 2); g.fill(); }
      }
      s.snakes.forEach((snake, who) => {
        if (snake.cells.length < 1) return;
        const line = (width, colour) => {
          g.strokeStyle = colour; g.lineWidth = width;
          g.beginPath();
          snake.cells.forEach(([x, y], k) => { const [px, py] = mid(x, y); if (k) g.lineTo(px, py); else g.moveTo(px, py); });
          g.stroke();
        };
        g.globalAlpha = snake.alive ? 1 : 0.65; // a line left behind still kills: it stays easy to see
        line(c * (mode.trails ? 0.62 : 0.86), mode.trails ? CREAM : INK); // an edge, so every colour reads on its ground
        line(c * (mode.trails ? 0.36 : 0.6), hex[who]);
        g.globalAlpha = 1;
        if (!snake.alive && !mode.trails) return;
        const at = [...mid(...snake.cells[0]), c * (mode.trails ? 0.95 : 0.8), snake.alive ? (P[who].away ? 0.6 : 1) : 0.45];
        if (sides) drawBand(g, sides[who], ...at);
        drawToken(g, P[who], ...at);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who >= 0 && s && msg && typeof msg === 'object' && run.phase !== 'pause') S.steer(s, who, msg.d);
  });

  return { sync: run.sync, stop: run.stop };
}

export default (ctx) => play(ctx, {
  cols: 40, rows: 22, rounds: 3,
  label: 'The squared sheet with the snakes on it. The line above it says what is happening.',
  go: 'Go! Eat the seeds to grow. Walls and snakes are deadly.',
  wait: (t) => Math.max(0.095, 0.15 - t * 0.001), // 7 squares a second, faster as the round goes on
  food: (n) => Math.max(3, n),
});
