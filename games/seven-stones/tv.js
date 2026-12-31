// Seven Stones on the TV: the ring in the middle with the seven stones round its edge, the builders who stand in
// it to lay them, and the defenders with their one ball outside the dashed guard line. The teams build in turn.
// The rules are in rules.js.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, HOT, SHADOW, FONT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as L from './rules.js';

const LIMIT = QUICK ? 8 : L.LIMIT; // seconds a round
const CHALK = 'rgba(246, 239, 221, .5)';

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, won = null, tickAt = 0; // won: the side that took the round

  const run = rounds(ctx, {
    label: 'The floor: the ring in the middle with the stones laid so far, the builders, and outside the dashed line the defenders with the ball. The line above it says what is happening.',
    rounds: QUICK ? 1 : 4,
    get go() { return `Go! The ${TEAMS[s.builders]} builds the pile. The ${TEAMS[1 - s.builders]} has the ball.`; },
    out: (id) => !!s?.players[seat(id)].out,
    view: (id) => { const who = seat(id), p = s?.players[who]; return { side: sides[who], mates: matesOf(P, sides, who), builds: !!p?.builds, out: !!p?.out, ball: !!s && s.ball.held === who, won }; },
    begin(n) { s = L.newRound(sides, L.builderOf(n), LIMIT); won = null; tickAt = 0; },
    step(t) {
      P.forEach((p, who) => { if (p.away) L.steer(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = L.step(s, STEP);
      if (ev.bounced && t - tickAt > 0.1) { tickAt = t; ctx.sound.play('tick'); }
      if (ev.thrown) { ctx.sound.play('bump'); run.tell(P[s.ball.by].id); }
      if (ev.got >= 0) run.tell(P[ev.got].id);
      if (ev.laid) { run.say.textContent = `${Math.round(s.stones)} of ${L.STONES} stones.`; ctx.sound.play('pickup'); }
      if (ev.out >= 0) {
        const n = L.builders(s);
        run.say.textContent = `${P[ev.out].name} is out.${n ? ` ${n} ${n === 1 ? 'builder' : 'builders'} left.` : ''}`;
        ctx.sound.play('out');
        run.tell(P[ev.out].id, { buzz: 200 });
        run.paintHud();
      }
      const order = L.over(s);
      if (!order) return null;
      won = sides[order[0][0]]; // rounds() says which team took it
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, L.W / L.H), u = box.w / L.W, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      const cx = X(L.CX), cy = Y(L.CY), ring = L.RING * u, laid = Math.floor(s.stones + 1e-9);
      g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.05);
      g.strokeRect(X(0), Y(0), box.w, box.h);
      g.setLineDash([u * 0.3, u * 0.25]); // the guard line: the defenders stay outside it
      g.beginPath(); g.arc(cx, cy, L.GUARD * u, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      g.fillStyle = SHADOW; // the ring: a darker floor, and the number of stones that stand
      g.beginPath(); g.arc(cx, cy, ring, 0, Math.PI * 2); g.fill();
      g.font = `${u * 1.1}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = CHALK;
      g.fillText(String(laid), cx, cy + u * 0.05);
      // The seven stones lie round the edge of the ring: a thin mark for one still flat, a thick block for one
      // that is laid, and the next one grows as the builders stand there.
      const part = (Math.PI * 2) / L.STONES, gap = 0.09;
      for (let k = 0; k < L.STONES; k++) {
        const from = -Math.PI / 2 + k * part + gap, full = part - gap * 2, share = Math.max(0, Math.min(1, s.stones - k));
        g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.05);
        g.beginPath(); g.arc(cx, cy, ring, from, from + full); g.stroke();
        if (share <= 0.02) continue;
        g.beginPath(); g.arc(cx, cy, ring, from, from + full * share);
        g.strokeStyle = INK; g.lineWidth = u * 0.34; g.stroke();
        g.strokeStyle = CREAM; g.lineWidth = u * 0.24; g.stroke();
      }
      g.font = `${u * 0.42}px ${FONT}`; g.fillStyle = CREAM; g.textAlign = 'left'; // who builds this round, in words
      g.fillText(`The ${TEAMS[s.builders]} builds`, X(0.25), Y(0.45));
      if (phase === 'play' && LIMIT - s.t < 10) { // the last seconds, counted down
        g.font = `${u * 0.8}px ${FONT}`; g.textAlign = 'center';
        g.lineWidth = Math.max(3, u * 0.12); g.strokeStyle = INK;
        const n = String(Math.max(1, Math.ceil(LIMIT - s.t)));
        g.strokeText(n, cx, Y(0.7)); g.fillText(n, cx, Y(0.7));
      }
      const b = s.ball, dot = (x, y) => {
        g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.035);
        g.beginPath(); g.arc(x, y, L.BALL * u, 0, Math.PI * 2); g.fill(); g.stroke();
      };
      s.players.forEach((p, who) => {
        const x = X(p.x), y = Y(p.y), r = p.r * u, alpha = p.out ? 0.3 : P[who].away ? 0.5 : 1; // a builder who is out stays where the ball found them, faint
        drawBand(g, p.side, x, y, r, alpha);
        drawToken(g, P[who], x, y, r, alpha);
        if (b.held === who) dot(x + Math.cos(p.a) * r * 1.5, y + Math.sin(p.a) * r * 1.5); // the ball in hand shows which way the throw will go
      });
      if (b.held >= 0) return;
      if (b.live) { // the flying ball has a tail; the dead one has none
        g.lineWidth = L.BALL * u * 0.9; g.strokeStyle = CHALK; g.lineCap = 'round';
        g.beginPath(); g.moveTo(X(b.x), Y(b.y)); g.lineTo(X(b.x - b.vx * 0.07), Y(b.y - b.vy * 0.07)); g.stroke();
        g.lineCap = 'butt';
      }
      dot(X(b.x), Y(b.y));
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) L.steer(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && L.throwBall(s, who)) { ctx.sound.play('bump'); run.tell(id); }
  });

  return { sync: run.sync, stop: run.stop };
}
