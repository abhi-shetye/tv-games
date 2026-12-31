// Try Line on the TV: touch rugby from above. A try zone at each end and one ball: carry it into the other
// team's zone for a try. The carrier's button passes, everyone else's is a dash; a touch on the carrier takes the ball.
import { QUICK } from '../../kit/pieces.js';
import { rounds, STEP } from '../../kit/stage.js';
import { steer } from '../../kit/field.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';
import * as T from './rules.js';
import { layout, chalk, teamStroke, scoreLine, clock, pieces, ball } from '../kick-about/pitch.js';

const PALE = 'rgba(246, 239, 221, .08)'; // the ground of a try zone, a shade lighter than the felt

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const away = (who) => P[who].away;
  let s = null, soundAt = 0;

  // Everyone's phone says who has the ball, so every phone hears of a change. buzz(who): how long that phone shakes.
  const tellAll = (buzz = () => 0) => P.forEach((p, who) => run.tell(p.id, buzz(who) ? { buzz: buzz(who) } : undefined));

  const run = rounds(ctx, {
    label: 'The rugby pitch from above: a try zone at each end, the players and the ball. The line above it says what is happening.',
    rounds: 1,
    go: 'Go! Cream carries the ball to the right, Red to the left.',
    tally: (id) => { const n = s.score[sides[seat(id)]]; return `${n} ${n === 1 ? 'try' : 'tries'}`; },
    stats: (p) => ({ Tries: s.tries[seat(p.id)], Tags: s.tags[seat(p.id)] }),
    view: (id) => ({ side: sides[seat(id)], mates: matesOf(P, sides, seat(id)), score: s.score, has: s.ball.held === seat(id), team: s.ball.held < 0 ? -1 : sides[s.ball.held] }),
    begin() { s = T.newMatch(sides, QUICK ? 8 : T.TIME); soundAt = 0; },
    step() {
      P.forEach((p, who) => { if (p.away) steer(s.players[who], 0, 0); }); // a phone that dropped out stands still
      const e = T.step(s, STEP, away);
      if (e.wall && s.t - soundAt > 0.1) { soundAt = s.t; ctx.sound.play('tick'); }
      if (e.tag >= 0) {
        run.say.textContent = `${P[e.tag].name} takes the ball from ${P[e.from].name}.`;
        ctx.sound.play('bump');
        tellAll((who) => (who === e.from ? 200 : who === e.tag ? 60 : 0));
      }
      if (e.caught >= 0) {
        run.say.textContent = `${P[e.caught].name} has the ball.`;
        ctx.sound.play('pickup');
        tellAll((who) => (who === e.caught ? 60 : 0));
      }
      if (e.try >= 0) {
        run.say.textContent = `A try by ${P[e.by].name} for the ${TEAMS[e.try]}. ${SHORT[0]} ${s.score[0]}, ${SHORT[1]} ${s.score[1]}.`;
        ctx.sound.play('burst');
        run.paintHud();
        tellAll(() => 150);
      }
      if (!e.done) return null;
      const [a, b] = s.score, line = a === b ? `A draw, ${a} all.` : `The ${TEAMS[a > b ? 0 : 1]} wins, ${Math.max(a, b)} to ${Math.min(a, b)}.`;
      queueMicrotask(() => { run.say.textContent = line; }); // after rounds() has named the team: this line has the score too
      return T.order(s).map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      if (!s) return;
      const L = layout(w, hgt), { u, X, Y } = L, b = s.ball, c = s.players[b.held];
      chalk(g, L);
      for (const side of [0, 1]) { // each try line in the line of the team that defends it: cream, or red and broken
        const x = side ? T.W - T.ZONE : T.ZONE;
        g.fillStyle = PALE;
        g.fillRect(X(side ? x : 0), Y(0), T.ZONE * u, T.H * u);
        g.beginPath(); g.moveTo(X(x), Y(0)); g.lineTo(X(x), Y(T.H));
        teamStroke(g, u, side);
      }
      scoreLine(g, L, s.score, clock(s.time - s.t));
      pieces(g, L, P, s.players, true, (who) => s.players[who].stand > 0); // a tagged player is faint while they stand
      ball(g, L, c ? { x: c.x + Math.cos(c.a) * c.r * 0.8, y: c.y + Math.sin(c.a) * c.r * 0.8, r: b.r } : b); // in the carrier's hands: on the side they face
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) steer(s.players[who], msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && T.press(s, who) === 'pass') { ctx.sound.play('skid'); tellAll(); }
  });

  return { sync: run.sync, stop: run.stop };
}
