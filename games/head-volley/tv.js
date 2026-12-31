// Head Volley on the TV: a side view of a court with a net in the middle. Every player is a round head on its
// team's side; the ball bounces off heads, walls and the net. Where it lands, the other team scores, and the
// next ball drops above the team that scored. The Cream team has the left half.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, WOOD, VERMILION, SHADOW, FONT } from '../../kit/stage.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';
import * as V from './rules.js';

const TARGET = QUICK ? 2 : 7; // points that win the match
const LIMIT = QUICK ? 8 : 180; // seconds: then the team with more points wins
const BAND = 1.51; // a band's outer edge, in radii of the piece inside it (see drawBand): the band is the head's rim

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const score = () => `${SHORT[0]} ${s.score[0]}, ${SHORT[1]} ${s.score[1]}.`;
  let s = null, soundAt = 0, warned = false;

  const run = rounds(ctx, {
    label: 'A side view of the court: a net in the middle, the heads of the Cream team on the left, those of the Red team on the right, and the ball. The line above it says what is happening.',
    rounds: 1,
    go: `Go! Keep the ball off your floor. First to ${TARGET} points.`,
    tally: (id) => { const n = s.score[sides[seat(id)]]; return `${n} ${n === 1 ? 'point' : 'points'}`; },
    stats: (p) => { const who = P.indexOf(p); return { 'Team points': s.score[sides[who]], Headers: s.heads[who].hits }; },
    view: (id) => { const who = seat(id); return { side: sides[who], mates: matesOf(P, sides, who), score: s.score }; },
    begin() { s = V.newRound(sides); soundAt = 0; warned = false; },
    step(t) {
      P.forEach((p, who) => { if (p.away) V.steer(s, who, 0); }); // a phone that dropped out stands still
      const { point, headed, bounced } = V.step(s, STEP);
      if ((headed.length || bounced) && t - soundAt > 0.1) { soundAt = t; ctx.sound.play(headed.length ? 'bump' : 'tick'); }
      if (point >= 0) {
        run.say.textContent = `A point for the ${TEAMS[point]}. ${score()} The next ball drops on their side.`;
        ctx.sound.play('pickup');
        run.paintHud();
        P.forEach((p, who) => run.tell(p.id, sides[who] === point ? undefined : { buzz: 120 })); // the team that let it land feels it
      }
      if (!warned && LIMIT > 30 && LIMIT - t <= 30) { warned = true; run.say.textContent = `30 seconds left. ${score()}`; }
      return V.over(s, TARGET, LIMIT) ? V.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const pad = Math.min(w, hgt) * 0.02, box = inside(w - pad * 2, hgt - pad * 2, V.W / V.H), u = box.w / V.W, x0 = box.x + pad, y0 = box.y + pad;
      const X = (x) => x0 + x * u, Y = (y) => y0 + y * u, ball = s.ball;
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.1, y0 + u * 0.14, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, box.h);
      g.fillStyle = WOOD; g.fillRect(x0, Y(V.FLOOR), box.w, (V.H - V.FLOOR) * u); // the floor, with each team's points on its own half
      g.fillStyle = INK; g.fillRect(x0, Y(V.FLOOR), box.w, Math.max(1.5, u * 0.04));
      g.font = `${u * 0.42}px ${FONT}`; g.textBaseline = 'middle';
      g.textAlign = 'left'; g.fillText(`${SHORT[0]} ${s.score[0]}`, X(0.3), Y((V.FLOOR + V.H) / 2 + 0.03));
      g.textAlign = 'right'; g.fillText(`${SHORT[1]} ${s.score[1]}`, X(V.W - 0.3), Y((V.FLOOR + V.H) / 2 + 0.03));
      g.fillRect(X(V.NET_X - V.NET_R), Y(V.NET_TOP), V.NET_R * 2 * u, (V.FLOOR - V.NET_TOP) * u); // the net: a post with a round top
      g.beginPath(); g.arc(X(V.NET_X), Y(V.NET_TOP), V.NET_R * u, 0, Math.PI * 2); g.fill();
      g.fillRect(X(ball.x - V.BALL), Y(V.FLOOR) - u * 0.07, V.BALL * 2 * u, u * 0.14); // a mark on the floor under the ball: where it will land
      if (phase === 'play' && LIMIT - s.t < 10) { // the last seconds, counted down over the net
        g.font = `${u * 0.9}px ${FONT}`; g.textAlign = 'center';
        g.fillText(String(Math.max(0, Math.ceil(LIMIT - s.t))), X(V.NET_X), Y(1));
      }
      s.heads.forEach((h, who) => { // a head is its piece with the team's band as its rim
        const alpha = P[who].away ? 0.5 : 1, r = (h.r * u) / BAND;
        drawBand(g, h.side, X(h.x), Y(h.y), r, alpha);
        drawToken(g, P[who], X(h.x), Y(h.y), r, alpha);
      });
      g.fillStyle = VERMILION; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.05);
      g.beginPath(); g.arc(X(ball.x), Y(ball.y), V.BALL * u, 0, Math.PI * 2); g.fill(); g.stroke();
      g.lineWidth = Math.max(2, u * 0.04); g.strokeRect(x0, y0, box.w, box.h);
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) V.steer(s, who, msg.s[0]);
    if (msg.a && run.phase === 'play') V.jump(s, who);
  });

  return { sync: run.sync, stop: run.stop };
}
