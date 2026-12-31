// Thin Ice on the TV: a floor of ice tiles over the felt. A tile cracks under whoever steps on it and falls a
// moment later; a leap carries a piece over a hole. The last one dry takes the round.
import { QUICK, namesText, tokenInfo } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, PRINT, VERMILION, SHADOW } from '../../kit/stage.js';
import * as T from './rules.js';

// A crack across a tile, as points from 0 to 1 each way: the long line, then a branch.
const CRACK = [[[0.18, 0.3], [0.45, 0.42], [0.38, 0.62], [0.68, 0.56], [0.84, 0.8]], [[0.45, 0.42], [0.64, 0.2]]];

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, crackAt = 0; // crackAt: when a crack was last sounded

  const run = rounds(ctx, {
    label: 'The floor of ice tiles with everyone on it. A cracked tile is about to fall; a gap is open water. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! The ice cracks under you. Keep moving, and leap over the holes.',
    out: (id) => !!s && !s.b[seat(id)].dry,
    view: (id) => ({ dry: !!s?.b[seat(id)].dry }),
    begin() {
      const old = s;
      s = T.newRound(P.length, QUICK);
      if (old) s.b.forEach((b, who) => T.stick(s, who, old.b[who].sx, old.b[who].sy)); // a thumb that never left its stick still counts
      crackAt = 0;
    },
    step(t) {
      P.forEach((p, who) => { if (p.away) T.stick(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = T.step(s, STEP);
      if (ev.cracked && t - crackAt > 0.12) { crackAt = t; ctx.sound.play('tick'); }
      if (ev.melt) run.say.textContent = 'The edge of the ice is breaking up.';
      if (ev.fell.length) {
        run.say.textContent = `${namesText(ev.fell.map((who) => P[who].name))} ${ev.fell.length > 1 ? 'fall' : 'falls'} in.`;
        ctx.sound.play('out');
        ev.fell.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      return ev.order && ev.order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      if (!s) return;
      const box = inside(w, hgt, T.COLS / T.ROWS), u = box.w / T.COLS;
      // The tiles: whole ones are cream card; a cracked one is pale, carries a crack and shrinks until it falls.
      const whole = new Path2D(), cracked = new Path2D(), cracks = new Path2D();
      s.ice.forEach((v, k) => {
        if (v === T.GONE) return;
        const x = box.x + (k % T.COLS) * u, y = box.y + Math.floor(k / T.COLS) * u;
        const gap = u * (0.03 + (v ? 0.14 * Math.min(1, 1 - (v - s.t) / T.FALL) : 0)), side = u - gap * 2;
        (v ? cracked : whole).rect(x + gap, y + gap, side, side);
        if (v) for (const part of CRACK) part.forEach(([px, py], i) => cracks[i ? 'lineTo' : 'moveTo'](x + gap + px * side, y + gap + py * side));
      });
      g.fillStyle = CREAM; g.fill(whole);
      g.fillStyle = PRINT; g.fill(cracked);
      g.strokeStyle = VERMILION; g.lineWidth = Math.max(2, u * 0.07); g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(cracks);

      s.b.forEach((b, who) => {
        const x = box.x + b.x * u, y = box.y + b.y * u, r = b.r * u;
        if (!b.dry) return drawToken(g, P[who], x, y, r * 0.75, 0.3); // where it went in
        const up = Math.sin(Math.PI * (1 - b.air / T.LEAP_TIME)); // 0 on the floor, 1 at the top of a leap
        if (b.air > 0) { g.fillStyle = SHADOW; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
        const big = b.air > 0 ? r * (1 + 0.3 * up) : r, top = b.air > 0 ? y - up * r * 0.9 : y;
        g.strokeStyle = INK; g.lineWidth = Math.max(3, big * 0.3); // an ink edge under the piece: its cream rim is lost on the ice
        g.beginPath();
        if (tokenInfo(P[who].token).shape === 'disc') g.arc(x, top, big, 0, Math.PI * 2); else g.roundRect(x - big, top - big, big * 2, big * 2, big * 0.3);
        g.stroke();
        return drawToken(g, P[who], x, top, big, P[who].away ? 0.5 : 1);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) T.stick(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && T.leap(s, who)) { ctx.sound.play('skid'); run.tell(id, { cool: T.LEAP_WAIT }); }
  });

  return { sync: run.sync, stop: run.stop };
}
