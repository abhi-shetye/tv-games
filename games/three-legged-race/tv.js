// Three-Legged Race on the TV: a running track with a lane for every pair. The two of a pair are tied together:
// the upper piece is the left leg and the lower piece the right leg, and each phone has one button, Step. A step
// counts only in turn; the mark in front of a pair shows the leg that steps next.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, drawToken, STEP, CREAM, INK, HOT } from '../../kit/stage.js';
import * as T from './rules.js';

const CHALK = 'rgba(246, 239, 221, .45)';

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const away = (who) => !!P[who]?.away;
  const gone = P.map(() => false); // who was away at the last look: the partner's phone is told when that changes
  let s = null;

  const run = rounds(ctx, {
    label: 'The running track, with a lane for every pair. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Left leg, right leg, in turn.',
    view: (id) => { const who = seat(id), mate = P[who ^ 1]; return { leg: T.legOf(who), mate: mate ? mate.name : '', alone: !mate || !!mate.away, home: !!s?.pairs[T.pairOf(who)].home }; },
    begin() { s = T.newRound(P.length, QUICK); },
    step() {
      P.forEach((p, who) => { if (away(who) !== gone[who]) { gone[who] = away(who); if (P[who ^ 1]) run.tell(P[who ^ 1].id); } });
      const { home, over } = T.step(s, STEP);
      for (const k of home) {
        const both = P.filter((_, who) => T.pairOf(who) === k);
        if (s.pairs[k].home === s.first) run.say.textContent = `${namesText(both.map((p) => p.name))} ${both.length > 1 ? 'are' : 'is'} home first!`;
        both.forEach((p) => run.tell(p.id, { buzz: 120 }));
      }
      return over ? T.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const n = s.pairs.length, lane = hgt / n, x0 = w * 0.08, x1 = w * 0.92, r = Math.min(lane * 0.24, w * 0.03);
      g.lineWidth = Math.max(1, hgt * 0.004);
      g.strokeStyle = CHALK; // chalk lane lines on the felt
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, Math.min(hgt - 1, Math.max(1, i * lane))); g.lineTo(w, Math.min(hgt - 1, Math.max(1, i * lane))); g.stroke(); }
      g.fillStyle = 'rgba(246, 239, 221, .7)';
      g.fillRect(x0 - r * 1.4 - 4, 0, Math.max(2, w * 0.003), hgt); // the start line
      const sq = Math.max(6, w * 0.008); // the line: two columns of cream and ink squares
      for (let y = 0, k = 0; y < hgt; y += sq, k++) for (let c = 0; c < 2; c++) { g.fillStyle = (k + c) % 2 ? INK : CREAM; g.fillRect(x1 + r * 1.4 + c * sq, y, sq, sq); }
      s.pairs.forEach((pair, k) => {
        const x = x0 + ((x1 - x0) * pair.x) / s.track, cy = (k + 0.5) * lane, down = s.t < pair.down;
        for (const leg of [0, 1]) {
          const who = k * 2 + leg, p = P[who], way = leg ? 1 : -1;
          if (!p) continue;
          // The leg that stepped last is a little in front. A pair that stumbles falls back and tips over.
          const front = down ? -0.5 : pair.steps && !pair.home ? (pair.turn === leg ? -0.3 : 0.3) : 0;
          g.save();
          g.translate(x + front * r, cy + way * r * (P[who ^ 1] ? 1 : 0));
          if (down) g.rotate(way * 0.5);
          drawToken(g, p, 0, 0, r, p.away ? 0.5 : 1);
          g.restore();
        }
        if (P[k * 2 + 1]) { // the knot that ties the two legs
          g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * 0.1);
          g.beginPath(); g.ellipse(x - (down ? r * 0.5 : 0), cy, r * 0.5, r * 0.3, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        }
        if (down) { // chalk marks where the pair stumbled
          g.strokeStyle = CREAM; g.lineWidth = Math.max(2, r * 0.14);
          g.beginPath();
          for (const turn of [-0.6, 0, 0.6]) { g.moveTo(x + Math.cos(turn) * r * 1.5, cy + Math.sin(turn) * r * 1.5); g.lineTo(x + Math.cos(turn) * r * 2.1, cy + Math.sin(turn) * r * 2.1); }
          g.stroke();
        } else if (!pair.home && P[k * 2 + 1] && !away(k * 2) && !away(k * 2 + 1)) { // the mark in front of the leg that steps next
          const mx = x + r * 1.75, my = cy + (pair.turn ? 1 : -1) * r;
          g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * 0.08);
          g.beginPath(); g.moveTo(mx, my - r * 0.4); g.lineTo(mx + r * 0.6, my); g.lineTo(mx, my + r * 0.4); g.closePath(); g.fill(); g.stroke();
        }
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (!s || who < 0 || !msg || typeof msg !== 'object' || msg.a !== 1 || run.phase !== 'play') return;
    if (T.tap(s, who, away) !== 'stumble') return;
    ctx.sound.play('skid');
    for (const k of [who, who ^ 1]) if (P[k]) run.tell(P[k].id, { buzz: 150 }); // both phones shake: the pair stumbled
  });

  return { sync: run.sync, stop: run.stop };
}
