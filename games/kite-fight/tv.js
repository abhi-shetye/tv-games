// Kite Fight on the TV: the sky, with every kite and the string from its flyer on the ground. Where two strings
// cross, the faster kite saws the other string through. The last kite flying takes the round.
import { QUICK, tokenInfo } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, PRINT, WOOD, VERMILION, SHADOW } from '../../kit/stage.js';
import * as K from './rules.js';

const LIMIT = QUICK ? 8 : 60; // seconds: after this the kites still up share the round
const BUZZ_GAP = 0.6; // seconds between two shakes of the same phone

export default function start(ctx) {
  const P = ctx.players, hex = P.map((p) => tokenInfo(p.token).hex);
  let s = null, buzzed = [], tickAt = 0;

  const run = rounds(ctx, {
    label: 'The sky with every kite and its string. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Cross a string while your kite is the faster one, and you cut it.',
    out: (id) => !!s && !s.kites[P.findIndex((p) => p.id === id)].up,
    view: (id) => ({ up: !!s?.kites[P.findIndex((p) => p.id === id)].up }),
    begin() { s = K.newRound(P.length, LIMIT); buzzed = P.map(() => -9); tickAt = 0; }, // the round clock starts again, so these clocks must too
    step(t) {
      P.forEach((p, who) => { if (p.away) K.fly(s, who, 0, 0); }); // a phone that dropped out lets its kite hang
      const { cut, frayed, gust, done } = K.step(s, STEP);
      const way = s.gust.dx < 0 ? 'left' : 'right';
      if (gust === 1) run.say.textContent = `A gust to the ${way} is coming.`;
      if (gust === 2) { run.say.textContent = `The gust blows to the ${way}. Kites that fly with it are faster.`; ctx.sound.play('skid'); }
      if (s.sparks.length && t - tickAt > 0.15) { tickAt = t; ctx.sound.play('tick'); }
      for (const who of frayed) if (t - buzzed[who] > BUZZ_GAP) { buzzed[who] = t; run.tell(P[who].id, { buzz: 60 }); } // your string is being sawn
      if (cut.length) {
        run.say.textContent = cut.map(({ who, by }) => `${P[by].name} cuts the string of ${P[who].name}.`).join(' ');
        ctx.sound.play('out');
        cut.forEach(({ who }) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      return done && done.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      if (!s) return;
      const pad = Math.min(w, hgt) * 0.02, box = inside(w - pad * 2, hgt - pad * 2, K.W / K.H), u = box.w / K.W, x0 = box.x + pad, y0 = box.y + pad;
      const X = (x) => x0 + x * u, Y = (y) => y0 + y * u;
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.06, y0 + u * 0.08, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, box.h); // the sky is a sheet of card
      g.save();
      g.beginPath(); g.rect(x0, y0, box.w, box.h); g.clip(); // a cut kite drifts off the sheet
      g.lineCap = 'round'; g.lineJoin = 'round';

      g.fillStyle = PRINT; // three printed clouds
      for (const [cx, cy, k] of [[3, 1.7, 1], [9.4, 2.9, 1.3], [13.7, 1.3, 0.8]]) {
        g.beginPath();
        for (const [dx, dy, r] of [[-0.7, 0.1, 0.45], [0, -0.15, 0.62], [0.75, 0.1, 0.5]]) { g.moveTo(X(cx + dx * k) + r * k * u, Y(cy + dy * k)); g.arc(X(cx + dx * k), Y(cy + dy * k), r * k * u, 0, Math.PI * 2); }
        g.fill();
      }

      // The gust: arrows that point its way. Thin and broken while it is on its way; thick, whole and moving while it blows.
      const gust = K.gustState(s);
      if (gust) {
        const { dx, dy } = s.gust, slide = gust === 2 ? (s.t - s.gust.at) * 4 * Math.sign(dx) : 0, len = 0.6;
        g.strokeStyle = INK; g.lineWidth = u * (gust === 2 ? 0.09 : 0.05);
        g.setLineDash(gust === 2 ? [] : [u * 0.12, u * 0.14]);
        for (let k = 0; k < 8; k++) {
          const cx = (((1 + (k % 4) * 4 + (k > 3 ? 2 : 0) + slide) % K.W) + K.W) % K.W, cy = k > 3 ? 5.6 : 2.2;
          const tx = cx + dx * len, ty = cy + dy * len;
          g.beginPath();
          g.moveTo(X(cx - dx * len), Y(cy - dy * len)); g.lineTo(X(tx), Y(ty));
          for (const turn of [2.5, -2.5]) { g.moveTo(X(tx), Y(ty)); g.lineTo(X(tx + (dx * Math.cos(turn) - dy * Math.sin(turn)) * 0.4), Y(ty + (dx * Math.sin(turn) + dy * Math.cos(turn)) * 0.4)); }
          g.stroke();
        }
        g.setLineDash([]);
      }

      g.fillStyle = WOOD; g.fillRect(x0, Y(K.GROUND), box.w, (K.H - K.GROUND) * u); // the ground the flyers stand on
      g.fillStyle = INK; g.fillRect(x0, Y(K.GROUND) - u * 0.03, box.w, u * 0.06);

      s.kites.forEach((k, who) => { // the strings: ink, with the flyer's colour down the middle
        g.beginPath();
        if (k.up) { g.moveTo(X(k.ax), Y(K.GROUND)); g.lineTo(X(k.x), Y(k.y)); }
        else { g.moveTo(X(k.x), Y(k.y)); g.quadraticCurveTo(X(k.x + 0.5), Y(k.y + 1), X(k.x - 0.2), Y(k.y + 1.9)); } // what is left of a cut string trails behind
        g.globalAlpha = k.up ? (P[who].away ? 0.5 : 1) : 0.4;
        g.strokeStyle = INK; g.lineWidth = u * 0.09; g.stroke();
        g.strokeStyle = hex[who]; g.lineWidth = u * 0.045; g.stroke();
      });
      g.globalAlpha = 1;

      for (const spark of s.sparks) { // a spark where a string is being sawn: it grows as the string wears
        const r = (0.2 + 0.3 * Math.min(1, s.kites[spark.on].wear / K.CUT)) * u;
        g.save();
        g.translate(X(spark.x), Y(spark.y)); g.rotate(s.t * 9);
        g.beginPath();
        for (let k = 0; k < 8; k++) { const far = k % 2 ? r * 0.4 : r, a = k * Math.PI / 4; g.lineTo(Math.cos(a) * far, Math.sin(a) * far); }
        g.closePath();
        g.fillStyle = VERMILION; g.fill();
        g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.025); g.stroke();
        g.restore();
      }

      s.kites.forEach((k, who) => {
        const r = k.r * u, alpha = k.up ? (P[who].away ? 0.5 : 1) : 0.4;
        g.save();
        g.translate(X(k.x), Y(k.y)); g.rotate(Math.max(-0.35, Math.min(0.35, k.vx * 0.07))); // it leans the way it flies
        g.globalAlpha = alpha;
        g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.035);
        g.beginPath(); g.moveTo(0, r * 1.3); g.lineTo(-r * 0.25, r * 1.7); g.lineTo(r * 0.25, r * 2.1); g.lineTo(0, r * 2.5); g.stroke(); // the tail
        g.beginPath(); g.moveTo(0, -r * 1.3); g.lineTo(r, 0); g.lineTo(0, r * 1.3); g.lineTo(-r, 0); g.closePath();
        g.fillStyle = hex[who]; g.fill(); g.stroke();
        g.beginPath(); g.moveTo(0, -r * 1.3); g.lineTo(0, r * 1.3); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); // the two sticks of the frame
        g.restore();
        drawToken(g, P[who], X(k.x), Y(k.y), r * 0.6, alpha);
        drawToken(g, P[who], X(k.ax), Y((K.GROUND + K.H) / 2), (K.H - K.GROUND) * 0.4 * u, P[who].away ? 0.5 : 1); // the flyer
      });
      g.restore();
    },
  });

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) K.fly(s, who, msg.s[0], msg.s[1]);
  });

  return { sync: run.sync, stop: run.stop };
}
