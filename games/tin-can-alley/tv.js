// Tin Can Alley on the TV: the stall with its three shelves, every player's crosshair with their piece on it, and
// the points of this round on the counter along the front.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, PRINT, WOOD, VERMILION, SHADOW, FONT } from '../../kit/stage.js';
import * as T from './rules.js';

const LIMIT = QUICK ? 8 : 45; // seconds a round lasts

export default function start(ctx) {
  const P = ctx.players, pos = (id) => P.findIndex((p) => p.id === id);
  let s = null;

  const run = rounds(ctx, {
    label: 'The stall: three shelves where cans pop up, a crosshair for every player, and the points of this round on the counter. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Shoot the cans. The star can is 3 points; the cat costs 2.',
    view: (id) => ({ score: s ? s.score[pos(id)] : 0 }),
    begin() { s = T.newRound(P.length, LIMIT); },
    step() {
      const { done } = T.step(s, STEP);
      return done && done.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      if (!s) return;
      const pad = Math.min(w, hgt) * 0.02, box = inside(w - pad * 2, hgt - pad * 2, T.W / T.H), u = box.w / T.W, x0 = box.x + pad, y0 = box.y + pad;
      const X = (x) => x0 + x * u, Y = (y) => y0 + y * u, edge = Math.max(1.5, u * 0.045);
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.06, y0 + u * 0.08, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, box.h); // the back of the stall
      g.lineJoin = 'round'; g.lineCap = 'round';

      // One thing on a shelf, drawn in units from the middle of its foot (up is -y).
      const thing = (th) => {
        const top = T.SHELVES[T.shelfOf(th)], taken = th.by >= 0, gone = Math.max(0, s.t - th.until);
        const shown = taken ? 1 : Math.min(1, (s.t - th.from) / T.RISE, 1 - gone / T.RISE); // how much of it is above the shelf
        if (shown <= 0) return;
        const fall = taken ? gone / T.AFTER : 0; // hit: it tips over and drops behind the shelf
        g.save();
        g.translate(X(T.xOf(th)), Y(top + (1 - shown) * T.CAN_H + fall * fall * T.CAN_H));
        g.rotate(fall * 1.3);
        g.scale(u, u);
        g.lineWidth = 0.05; g.strokeStyle = INK;
        if (th.kind === 'cat') { // the cat: an ink shape with ears, a tail and two pale eyes
          g.fillStyle = INK;
          g.beginPath(); g.ellipse(0, -0.44, 0.42, 0.44, 0, 0, Math.PI * 2); g.arc(0, -0.98, 0.3, 0, Math.PI * 2); g.fill();
          g.beginPath(); for (const k of [-1, 1]) { g.moveTo(k * 0.29, -1.02); g.lineTo(k * 0.23, -1.4); g.lineTo(k * 0.04, -1.2); } g.fill();
          g.lineWidth = 0.11; g.beginPath(); g.moveTo(0.36, -0.14); g.quadraticCurveTo(0.74, -0.2, 0.6, -0.72); g.stroke();
          g.fillStyle = CREAM; g.beginPath(); g.arc(-0.12, -1, 0.065, 0, Math.PI * 2); g.arc(0.12, -1, 0.065, 0, Math.PI * 2); g.fill();
        } else { // a can: pale with two ribs; the star can is the accent with a star on it
          g.fillStyle = th.kind === 'star' ? VERMILION : PRINT;
          g.beginPath(); g.rect(-0.4, -1.2, 0.8, 1.2); g.fill(); g.stroke();
          g.fillStyle = CREAM; g.beginPath(); g.ellipse(0, -1.2, 0.4, 0.1, 0, 0, Math.PI * 2); g.fill(); g.stroke(); // the lid
          g.beginPath();
          if (th.kind === 'star') { for (let k = 0; k < 10; k++) { const far = k % 2 ? 0.13 : 0.3, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(Math.cos(a) * far, -0.55 + Math.sin(a) * far); } g.fill(); }
          else { g.moveTo(-0.4, -0.85); g.lineTo(0.4, -0.85); g.moveTo(-0.4, -0.3); g.lineTo(0.4, -0.3); g.stroke(); }
        }
        g.restore();
        if (taken) drawToken(g, P[th.by], X(T.xOf(th)), Y(top - T.CAN_H / 2), 0.3 * u, 1 - fall); // who took it
      };
      T.SHELVES.forEach((top, shelf) => {
        g.save();
        g.beginPath(); g.rect(x0, y0, box.w, Y(top) - y0); g.clip(); // a thing comes up from behind its shelf
        for (const th of s.things) if (T.shelfOf(th) === shelf) thing(th);
        g.restore();
        g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = edge;
        g.beginPath(); g.rect(X(0.8), Y(top), (T.W - 1.6) * u, 0.28 * u); g.fill(); g.stroke();
      });

      g.fillStyle = WOOD; g.fillRect(x0, Y(T.COUNTER), box.w, (T.H - T.COUNTER) * u); // the counter, with the points of this round
      g.fillStyle = INK; g.fillRect(x0, Y(T.COUNTER) - edge / 2, box.w, edge);
      g.font = `${0.62 * u}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      P.forEach((p, who) => {
        const cx = (who + 0.5) * T.W / P.length, cy = (T.COUNTER + T.H) / 2;
        drawToken(g, p, X(cx - 0.42), Y(cy), 0.4 * u, p.away ? 0.5 : 1);
        g.fillStyle = INK; g.fillText(String(s.score[who]), X(cx + 0.14), Y(cy + 0.04));
      });

      g.strokeStyle = INK; g.lineWidth = u * 0.05; // where a shot went: a ring that opens and fades
      for (const mark of s.marks) {
        const age = (s.t - mark.at) / T.MARK;
        g.globalAlpha = 1 - age;
        g.beginPath(); g.arc(X(mark.x), Y(mark.y), (0.1 + age * 0.45) * u, 0, Math.PI * 2); g.stroke();
      }

      const R = 0.4 * u, r = (P.length > 4 ? 0.3 : 0.36) * u;
      s.aims.forEach((a, who) => {
        const x = X(a.x), y = Y(a.y), alpha = P[who].away ? 0.5 : 1;
        g.globalAlpha = alpha;
        for (const [colour, width] of [[CREAM, 0.14], [INK, 0.06]]) { // ink with a cream edge: it shows on the card, on a can and on the cat
          g.strokeStyle = colour; g.lineWidth = width * u;
          g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2);
          for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), d = Math.sin(k * Math.PI / 2); g.moveTo(x + c * R * 0.5, y + d * R * 0.5); g.lineTo(x + c * R * 1.45, y + d * R * 1.45); }
          g.stroke();
        }
        g.globalAlpha = 1;
        drawToken(g, P[who], x + R * 1.3, y + R * 1.3, r, alpha); // the piece rides on the crosshair, clear of what it aims at
      });

      const left = Math.max(0, 1 - s.t / s.limit); // the time left: a bar along the top that runs down
      g.fillStyle = s.limit - s.t < 5 ? VERMILION : INK;
      g.fillRect(x0, y0, box.w * left, u * 0.12);
    },
  });

  ctx.onInput((id, msg) => {
    const who = pos(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.p)) T.aim(s, who, msg.p[0], msg.p[1]);
    if (!msg.a || run.phase !== 'play') return;
    const shot = T.shoot(s, who);
    if (!shot) return; // too soon after the last shot
    ctx.sound.play(shot.kind === 'cat' ? 'out' : shot.kind === 'star' ? 'burst' : shot.kind ? 'pickup' : 'tick');
    if (!shot.kind) return;
    if (shot.kind === 'star') run.say.textContent = `${P[who].name} hits the star can: 3 points.`;
    if (shot.kind === 'cat') run.say.textContent = `${P[who].name} hits the cat: 2 points off.`;
    run.tell(id, shot.kind === 'cat' ? { buzz: 200 } : undefined);
  });

  return { sync: run.sync, stop: run.stop };
}
