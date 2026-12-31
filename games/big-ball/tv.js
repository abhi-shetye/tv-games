// Big Ball on the TV: a floor from above with one huge ball in the middle and an end line near each end. Two
// teams push the ball with their pieces; wholly over the other team's line is a point. One match, first to two.
import { QUICK } from '../../kit/pieces.js';
import { rounds, STEP } from '../../kit/stage.js';
import { steer } from '../../kit/field.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';
import * as B from './rules.js';
import { layout, chalk, teamStroke, scoreLine, clock, pieces, ball } from '../kick-about/pitch.js';

const PALE = 'rgba(246, 239, 221, .08)'; // the ground behind an end line, a shade lighter than the felt

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, won = null, lead = -1; // won: the side that took the match, -1 for a draw, null while it is on; lead: the side that has the ball in the other half, or -1

  const run = rounds(ctx, {
    label: 'The floor from above: one huge ball, an end line near each end, and the players. The line above it says what is happening.',
    rounds: 1,
    go: 'Push! Cream pushes the ball to the right, Red to the left.',
    tally: (id) => { const n = s.score[sides[seat(id)]]; return `${n} ${n === 1 ? 'point' : 'points'}`; },
    stats: (p) => ({ 'Team points': s.score[sides[seat(p.id)]], 'Time pushing': `${Math.round(s.pushed[seat(p.id)])} s` }),
    view: (id) => ({ side: sides[seat(id)], mates: matesOf(P, sides, seat(id)), score: s.score, won }),
    begin() { s = B.newMatch(sides, QUICK ? 8 : B.TIME, QUICK ? 1 : B.TARGET); won = null; lead = -1; },
    step() {
      P.forEach((p, who) => { if (p.away) steer(s.players[who], 0, 0); }); // a phone that dropped out stands still
      const e = B.step(s, STEP);
      if (e.point >= 0) {
        run.say.textContent = `A point for the ${TEAMS[e.point]}. ${SHORT[0]} ${s.score[0]}, ${SHORT[1]} ${s.score[1]}.`;
        ctx.sound.play('burst');
        run.paintHud();
        P.forEach((p) => run.tell(p.id, { buzz: 150 }));
        lead = -1; // the ball is back in the middle
      }
      const far = s.ball.x - B.W / 2; // who is ahead changes only when the ball has clearly moved, not at every twitch
      const now = Math.abs(far) < B.MID ? -1 : Math.abs(far) > 0.8 ? (far > 0 ? 0 : 1) : lead;
      if (now !== lead && !e.done) {
        lead = now;
        run.say.textContent = lead < 0 ? 'The ball is back in the middle.' : `The ${TEAMS[lead]} is ahead: the ball is in the ${SHORT[1 - lead]} half.`;
      }
      if (!e.done) return null;
      const order = B.order(s), [a, b] = s.score;
      won = order.length > 1 ? sides[order[0][0]] : -1;
      const line = won < 0 ? `A draw, ${a} all, with the ball in the middle.`
        : a === b ? `${a} all. The ${TEAMS[won]} wins: the ball is in the ${SHORT[1 - won]} half.` : `The ${TEAMS[won]} wins, ${Math.max(a, b)} to ${Math.min(a, b)}.`;
      queueMicrotask(() => { run.say.textContent = line; }); // after rounds() has named the team: this line says why
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      if (!s) return;
      const L = layout(w, hgt), { u, X, Y } = L;
      chalk(g, L);
      for (const side of [0, 1]) { // each end line in the line of the team that defends it: cream, or red and broken
        const x = side ? B.W - B.LINE : B.LINE;
        g.fillStyle = PALE;
        g.fillRect(X(side ? x : 0), Y(0), B.LINE * u, B.H * u);
        g.beginPath(); g.moveTo(X(x), Y(0)); g.lineTo(X(x), Y(B.H));
        teamStroke(g, u, side);
      }
      scoreLine(g, L, s.score, clock(s.time - s.t));
      ball(g, L, s.ball);
      g.beginPath(); g.arc(X(s.ball.x), Y(s.ball.y), s.ball.r * u * 0.7, 0, Math.PI * 2); g.stroke(); // a printed ring, so it reads as a ball
      pieces(g, L, P, s.players);
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) steer(s.players[who], msg.s[0], msg.s[1]);
  });

  return { sync: run.sync, stop: run.stop };
}
