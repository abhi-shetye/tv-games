// Tied Together on the TV: a round island from above, as in Bumper Arena, with the discs tied two and two by a
// rope. A rope sweeps the other discs along. The last pair with a disc on the island takes the round.
import { QUICK } from '../../kit/pieces.js';
import { rounds, drawToken, STEP, CREAM, INK, PRINT, WOOD, VERMILION, SHADOW } from '../../kit/stage.js';
import * as T from './rules.js';

const HOLD = QUICK ? 0 : T.HOLD, SHRINK = QUICK ? 6 : T.SHRINK; // seconds before the island shrinks, and until it is gone
const FALL = 0.4; // seconds a disc that is out takes to drop out of sight

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, bumpAt = 0;

  const run = rounds(ctx, {
    label: 'The island with the discs on it, tied two and two by ropes. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Stay on the island. Your rope sweeps the others along.',
    out: (id) => !!s && !s.discs[seat(id)].alive,
    view: (id) => { const who = seat(id), mate = T.mateOf(s, who); return { alive: s.discs[who].alive, mate: P[mate]?.name ?? null, mateIn: !!s.discs[mate]?.alive }; },
    begin() { s = T.newRound(P.length, HOLD, SHRINK); bumpAt = 0; },
    step(t) {
      P.forEach((p, who) => { if (p.away) T.drive(s, who, 0, 0); }); // a phone that dropped out stands still
      const e = T.step(s, STEP);
      if (e.bumped && t - bumpAt > 0.08) { bumpAt = t; ctx.sound.play('bump'); }
      for (const who of e.fell) {
        const mate = T.mateOf(s, who);
        run.say.textContent = `${P[who].name} is out.${s.discs[mate]?.alive ? ` ${P[mate].name} plays on without the rope.` : ''}`;
        ctx.sound.play('out');
        run.tell(P[who].id, { buzz: 200 });
        if (mate >= 0) run.tell(P[mate].id); // that phone says whether the rope is still there
      }
      if (e.fell.length) run.paintHud();
      const order = T.order(s);
      return order && order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const cx = w / 2, cy = hgt / 2, unit = Math.min(w, hgt) * 0.46, r = s.radius * unit; // unit: pixels in one island radius
      const circle = (x, y, rad) => { g.beginPath(); g.arc(x, y, Math.max(0, rad), 0, Math.PI * 2); };
      if (r > 1) {
        g.fillStyle = SHADOW; circle(cx, cy + unit * 0.03, r); g.fill();
        g.fillStyle = CREAM; circle(cx, cy, r); g.fill();
        g.strokeStyle = PRINT; g.lineWidth = Math.max(1, unit * 0.006);
        circle(cx, cy, r * 0.66); g.stroke();
        circle(cx, cy, r * 0.33); g.stroke();
        const edge = Math.min(r, Math.max(3, unit * 0.022)); // the vermilion rim is the danger line
        g.strokeStyle = VERMILION; g.lineWidth = edge;
        circle(cx, cy, r - edge / 2); g.stroke();
      }
      g.lineCap = 'round';
      for (let i = 0; i + 1 < s.discs.length; i += 2) { // the ropes: wood with an ink edge, between two discs that are both in
        const a = s.discs[i], b = s.discs[i + 1];
        if (!a.alive || !b.alive) continue;
        for (const [colour, wide] of [[INK, T.ROPE * 3.2], [WOOD, T.ROPE * 2]]) {
          g.strokeStyle = colour; g.lineWidth = wide * unit;
          g.beginPath(); g.moveTo(cx + a.x * unit, cy + a.y * unit); g.lineTo(cx + b.x * unit, cy + b.y * unit); g.stroke();
        }
      }
      s.discs.forEach((d, who) => {
        const size = d.alive ? 1 : phase === 'play' ? 1 - (s.t - d.outAt) / FALL : 0; // a disc that is out drops out of sight
        if (size <= 0) return;
        const x = cx + d.x * unit, y = cy + d.y * unit, br = T.BODY * unit * size;
        g.fillStyle = SHADOW; circle(x, y + br * 0.2, br); g.fill();
        drawToken(g, P[who], x, y, br, P[who].away ? 0.5 : 1);
      });
    },
  });

  ctx.onInput((id, msg) => {
    if (s && msg && typeof msg === 'object' && Array.isArray(msg.s)) T.drive(s, seat(id), msg.s[0], msg.s[1]);
  });

  return { sync: run.sync, stop: run.stop };
}
