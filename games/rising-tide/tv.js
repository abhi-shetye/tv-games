// Rising Tide on the TV: a side view. Ledges slide down into the sea, slowly at first and then faster, and every
// piece jumps up them to stay dry. Touch the sea and you are out. The last one dry takes the round.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, WOOD, VERMILION, SHADOW } from '../../kit/stage.js';
import * as R from './rules.js';

const FROM = QUICK ? 40 : 0; // seconds into the slide at which a round starts: QUICK starts when the ledges fall fast
const LIMIT = FROM + (QUICK ? 8 : 75); // seconds: by then nobody is dry; if some are, they share the round

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, soundAt = 0;

  const run = rounds(ctx, {
    label: 'A side view: ledges that slide down into the sea, and the pieces that jump up them. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Jump up the ledges. The sea takes whoever touches it.',
    out: (id) => !!s && !s.pieces[seat(id)]?.alive,
    view: (id) => ({ alive: !!s.pieces[seat(id)]?.alive }),
    begin() {
      const old = s?.pieces;
      s = R.newRound(P.length, FROM);
      soundAt = 0;
      old?.forEach((p, who) => R.steer(s, who, p.sx)); // a stick that is held over the count still counts at "Go"
    },
    step(t) {
      P.forEach((p, who) => { if (p.away) R.steer(s, who, 0); }); // a phone that dropped out stands still
      const { died, jumped } = R.step(s, STEP);
      if (jumped.length && t - soundAt > 0.12) { soundAt = t; ctx.sound.play('tick'); }
      if (died.length) {
        run.say.textContent = `${died.map((who) => P[who].name).join(' and ')} ${died.length > 1 ? 'are' : 'is'} out.`;
        ctx.sound.play('out');
        died.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      return R.over(s, LIMIT) ? R.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const pad = Math.min(w, hgt) * 0.02, box = inside(w - pad * 2, hgt - pad * 2, R.W / R.H), u = box.w / R.W, x0 = box.x + pad, y0 = box.y + pad;
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.1, y0 + u * 0.14, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, box.h);
      g.save();
      g.beginPath(); g.rect(x0, y0, box.w, box.h); g.clip(); // a ledge shows only where it is over the sheet
      g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.03);
      for (const l of s.ledges) { g.fillRect(x0 + l.x * u, y0 + l.y * u, l.w * u, R.THICK * u); g.strokeRect(x0 + l.x * u, y0 + l.y * u, l.w * u, R.THICK * u); }
      s.pieces.forEach((p, who) => { // a piece that is out fades where it went in
        const alpha = p.alive ? (P[who].away ? 0.5 : 1) : 1 - (s.t - p.outAt) * 2;
        if (alpha > 0) drawToken(g, P[who], x0 + p.x * u, y0 + p.y * u, R.BODY * u, alpha);
      });
      g.beginPath(); // the sea: ink, over the pieces it has taken, with the accent along its edge
      for (let x = 0; x <= R.W; x += 0.25) g.lineTo(x0 + x * u, y0 + (R.SEA + Math.sin(x * 2 + s.t * 1.5) * 0.07) * u);
      g.strokeStyle = VERMILION; g.lineWidth = u * 0.2; g.stroke(); // the fill below covers the lower half of this line
      g.lineTo(x0 + box.w, y0 + box.h); g.lineTo(x0, y0 + box.h); g.closePath();
      g.fillStyle = INK; g.fill();
      g.restore();
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.04); g.strokeRect(x0, y0, box.w, box.h);
    },
  });

  ctx.onInput((id, msg) => {
    if (!s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) R.steer(s, seat(id), msg.s[0]);
    if (msg.a && run.phase === 'play') R.jump(s, seat(id));
  });

  return { sync: run.sync, stop: run.stop };
}
