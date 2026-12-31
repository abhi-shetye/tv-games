// Four Walls on the TV: a square table from above. Every player guards one wall with a paddle; a wall that
// nobody guards is solid. Let the ball through and you lose a life. The last player in takes the round.
import { QUICK, tokenInfo } from '../../kit/pieces.js';
import { rounds, drawToken, STEP, CREAM, INK, PRINT, VERMILION, SHADOW } from '../../kit/stage.js';
import * as F from './rules.js';

const LIVES = QUICK ? 1 : 3;
const LIMIT = QUICK ? 8 : 90; // seconds: after this the players still in share the round, most lives first

export default function start(ctx) {
  const P = ctx.players, hex = P.map((p) => tokenInfo(p.token).hex);
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, soundAt = 0;

  const run = rounds(ctx, {
    label: 'The table with the ball and the paddles. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Keep the ball off your wall.',
    out: (id) => !!s && !s.lives[seat(id)],
    view: (id) => ({ wall: seat(id), lives: s.lives[seat(id)] }),
    begin() {
      const pads = s?.pads; // a paddle stays under its finger from round to round
      s = F.newRound(P.length, LIVES);
      if (pads) s.pads = pads;
      soundAt = 0;
    },
    step(t) {
      const e = F.step(s, STEP);
      if ((e.hit || e.wall) && t - soundAt > 0.06) { soundAt = t; ctx.sound.play(e.hit ? 'bump' : 'tick'); }
      if (e.lost >= 0) {
        const left = s.lives[e.lost], name = P[e.lost].name;
        run.say.textContent = left ? `${name} lets it through. ${left} ${left === 1 ? 'life' : 'lives'} left.` : `${name} is out. That wall is solid now.`;
        ctx.sound.play('out');
        run.tell(P[e.lost].id, { buzz: left ? 120 : 200 });
        if (!left) run.paintHud();
      }
      return F.over(s, LIMIT) ? F.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const u = Math.min(w / 1.25, hgt / (P.length > 2 ? 1.25 : 1.08)), x0 = (w - u) / 2, y0 = (hgt - u) / 2; // the sheet, with room round it for the pieces
      // A spot as wall k sees it: d is how far in from the wall's line (less than 0 is behind it), a how far along it.
      const spot = (k, d, a) => { const n = k === 1 || k === 2 ? 1 - d : d; return k < 2 ? [x0 + n * u, y0 + a * u] : [x0 + a * u, y0 + n * u]; };
      const box = (k, d0, a0, d1, a1) => { const [ax, ay] = spot(k, d0, a0), [bx, by] = spot(k, d1, a1); return [Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)]; };
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.012, y0 + u * 0.016, u, u);
      g.fillStyle = CREAM; g.fillRect(x0, y0, u, u);
      g.strokeStyle = PRINT; g.lineWidth = Math.max(2, u * 0.006); // printed on the sheet: the spot the ball is served from
      g.beginPath(); g.arc(x0 + u / 2, y0 + u / 2, u * 0.09, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = INK; g.strokeRect(x0, y0, u, u);
      for (let k = 0; k < 4; k++) {
        const p = P[k];
        if (!p || !s.lives[k]) { // a solid wall: thick ink, and the faded piece of the player whose wall it was
          g.fillStyle = INK; g.fillRect(...box(k, -0.03, -0.03, 0, 1.03));
          if (p) drawToken(g, p, ...spot(k, -0.08, 0.5), u * 0.04, 0.3);
          continue;
        }
        const at = s.pads[k], bat = box(k, F.GAP - 0.024, at - F.PAD, F.GAP, at + F.PAD);
        g.globalAlpha = p.away ? 0.5 : 1;
        g.fillStyle = hex[k]; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.004);
        g.fillRect(...bat); g.strokeRect(...bat);
        g.fillStyle = CREAM; // a pip for every life, in a row beside the piece
        for (let i = 0; i < s.lives[k]; i++) { g.beginPath(); g.arc(...spot(k, -0.08, at + 0.075 + i * 0.034), u * 0.013, 0, Math.PI * 2); g.fill(); }
        g.globalAlpha = 1;
        drawToken(g, p, ...spot(k, -0.08, at), u * 0.04, p.away ? 0.5 : 1); // the piece stands behind its paddle
      }
      const bx = x0 + s.ball.x * u, by = y0 + s.ball.y * u;
      g.fillStyle = INK; g.beginPath(); g.arc(bx, by, F.BALL * u, 0, Math.PI * 2); g.fill();
      if (s.wait <= 0) return;
      g.strokeStyle = VERMILION; g.lineWidth = Math.max(2, u * 0.008); // a vermilion ring: the ball waits to be served
      g.beginPath(); g.arc(bx, by, F.BALL * u * 1.8, 0, Math.PI * 2); g.stroke();
    },
  });

  ctx.onInput((id, msg) => {
    if (s && msg && typeof msg === 'object') F.slide(s, seat(id), msg.p);
  });

  return { sync: run.sync, stop: run.stop };
}
