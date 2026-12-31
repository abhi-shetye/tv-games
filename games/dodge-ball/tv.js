// Dodge Ball on the TV: a court with a team in each half and a few balls. Hit the other team with a thrown ball to
// put them out; a player who is out throws from behind the other team's back line. The rules are in rules.js.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, HOT, SHADOW, FONT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as D from './rules.js';

const LIMIT = QUICK ? 8 : D.LIMIT; // seconds a round
const CHALK = 'rgba(246, 239, 221, .5)';

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const names = (list) => list.map((who) => P[who].name).join(' and ');
  let s = null, won = null, tickAt = 0; // won: the side that took the round, -1 when it is shared

  const run = rounds(ctx, {
    label: 'The court: a team in each half, the balls, and behind each back line the players who are out. The line above it says what is happening.',
    rounds: QUICK ? 1 : 5,
    go: 'Go! Pick up a ball and throw it at the other team.',
    out: (id) => !!s?.players[seat(id)].out,
    view: (id) => { const who = seat(id), p = s?.players[who]; return { side: sides[who], mates: matesOf(P, sides, who), out: !!p?.out, ball: !!p && p.ball >= 0, won }; },
    begin() { s = D.newRound(sides, LIMIT); won = null; tickAt = 0; },
    step(t) {
      P.forEach((p, who) => { if (p.away) D.steer(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = D.step(s, STEP);
      if (ev.bounced && t - tickAt > 0.1) { tickAt = t; ctx.sound.play('tick'); }
      if (ev.picked.length) ctx.sound.play('pickup');
      if (ev.thrown.length) ctx.sound.play('bump');
      [...ev.picked, ...ev.thrown].forEach((who) => run.tell(P[who].id));
      if (ev.out.length) {
        const side = sides[ev.out[0]], n = D.left(s, side);
        run.say.textContent = `${names(ev.out)} ${ev.out.length > 1 ? 'are' : 'is'} out.${ev.out.every((who) => sides[who] === side) && n ? ` The ${TEAMS[side]} has ${n} left.` : ''}`;
        ctx.sound.play('out');
        ev.out.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      const order = D.over(s);
      if (!order) return null;
      won = order.length > 1 ? sides[order[0][0]] : -1; // rounds() says which team took it
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, D.W / D.H), u = box.w / D.W, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      g.fillStyle = SHADOW; // the strips behind the back lines are darker: the players who are out stand there
      g.fillRect(X(0), Y(0), D.BACK * u, box.h);
      g.fillRect(X(D.W - D.BACK), Y(0), D.BACK * u, box.h);
      g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.05); // chalk on the felt: the court, the back lines and the middle line
      g.strokeRect(X(0), Y(0), box.w, box.h);
      g.beginPath();
      for (const x of [D.BACK, D.W - D.BACK]) { g.moveTo(X(x), Y(0)); g.lineTo(X(x), Y(D.H)); }
      g.stroke();
      g.strokeStyle = CREAM; g.lineWidth = Math.max(3, u * 0.09);
      g.beginPath(); g.moveTo(X(D.MID), Y(0)); g.lineTo(X(D.MID), Y(D.H)); g.stroke();
      if (phase === 'play' && LIMIT - s.t < 10) { // the last seconds, counted down
        g.font = `${u * 0.8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = Math.max(3, u * 0.12); g.strokeStyle = INK; g.fillStyle = CREAM;
        const n = String(Math.max(1, Math.ceil(LIMIT - s.t)));
        g.strokeText(n, X(D.MID), Y(0.7)); g.fillText(n, X(D.MID), Y(0.7));
      }
      const ball = (x, y) => { g.beginPath(); g.arc(x, y, D.BALL * u, 0, Math.PI * 2); g.fill(); g.stroke(); };
      g.fillStyle = HOT; g.strokeStyle = INK;
      for (const b of s.balls) {
        if (b.held >= 0) continue;
        if (b.live) { // a flying ball has a tail; a dead one has none
          g.lineWidth = D.BALL * u * 0.9; g.strokeStyle = CHALK; g.lineCap = 'round';
          g.beginPath(); g.moveTo(X(b.x), Y(b.y)); g.lineTo(X(b.x - b.vx * 0.07), Y(b.y - b.vy * 0.07)); g.stroke();
          g.strokeStyle = INK; g.lineCap = 'butt';
        }
        g.lineWidth = Math.max(1.5, u * 0.035);
        ball(X(b.x), Y(b.y));
      }
      s.players.forEach((p, who) => {
        const x = X(p.x), y = Y(p.y), r = p.r * u, alpha = P[who].away ? 0.5 : 1;
        drawBand(g, p.side, x, y, r, alpha);
        drawToken(g, P[who], x, y, r, alpha);
        if (p.ball < 0) return;
        g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.035); // the ball in hand shows which way the throw will go
        ball(x + Math.cos(p.a) * r * 1.5, y + Math.sin(p.a) * r * 1.5);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) D.steer(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && D.throwBall(s, who)) { ctx.sound.play('bump'); run.tell(id); }
  });

  return { sync: run.sync, stop: run.stop };
}
