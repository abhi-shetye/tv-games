// Kick About on the TV: a football pitch from above with a goal at each end and one ball. Two teams; the stick
// runs, the button kicks the ball when you are next to it and is a short dash when you are not. One match.
import { QUICK } from '../../kit/pieces.js';
import { rounds, STEP, SHADOW } from '../../kit/stage.js';
import { steer } from '../../kit/field.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';
import * as K from './rules.js';
import { layout, chalk, teamStroke, scoreLine, clock, pieces, ball } from './pitch.js';

const NET = 0.7; // units: how far the goals stand out behind the goal lines

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, soundAt = 0, golden = false;

  const run = rounds(ctx, {
    label: 'The football pitch from above: a goal at each end, the players and the ball. The line above it says what is happening.',
    rounds: 1,
    go: 'Kick off! Cream attacks to the right, Red to the left.',
    tally: (id) => { const n = s.score[sides[seat(id)]]; return `${n} ${n === 1 ? 'goal' : 'goals'}`; },
    stats: (p) => ({ Goals: s.goals[seat(p.id)], 'Team goals': s.score[sides[seat(p.id)]] }),
    view: (id) => ({ side: sides[seat(id)], mates: matesOf(P, sides, seat(id)), score: s.score, golden }),
    begin() { s = K.newMatch(sides, QUICK ? 8 : K.TIME, QUICK ? 0 : K.EXTRA); soundAt = 0; golden = false; },
    step() {
      P.forEach((p, who) => { if (p.away) steer(s.players[who], 0, 0); }); // a phone that dropped out stands still
      const e = K.step(s, STEP);
      if (e.wall && s.t - soundAt > 0.1) { soundAt = s.t; ctx.sound.play('tick'); }
      if (e.goal >= 0) {
        run.say.textContent = `${e.scorer < 0 ? 'An own goal' : `${P[e.scorer].name} scores`} for the ${TEAMS[e.goal]}. ${SHORT[0]} ${s.score[0]}, ${SHORT[1]} ${s.score[1]}.`;
        ctx.sound.play('burst');
        run.paintHud();
        P.forEach((p) => run.tell(p.id, { buzz: 150 }));
      }
      if (!e.done && !golden && s.t >= s.time) {
        golden = true;
        run.say.textContent = 'Level at full time. Golden goal: the next goal wins.';
        run.tellAll();
      }
      if (!e.done) return null;
      const [a, b] = s.score, line = a === b ? `A draw, ${a} all.` : `The ${TEAMS[a > b ? 0 : 1]} wins, ${Math.max(a, b)} to ${Math.min(a, b)}.`;
      queueMicrotask(() => { run.say.textContent = line; }); // after rounds() has named the team: this line has the score too
      return K.order(s).map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      if (!s) return;
      const L = layout(w, hgt, NET), { u, X, Y } = L, top = (K.H - K.MOUTH) / 2;
      chalk(g, L);
      g.beginPath(); g.arc(X(K.W / 2), Y(K.H / 2), u * 1.3, 0, Math.PI * 2); g.stroke(); // the centre circle
      g.strokeRect(X(0), Y(K.H / 2 - 2.3), u * 1.7, u * 4.6); // the two goal areas
      g.strokeRect(X(K.W - 1.7), Y(K.H / 2 - 2.3), u * 1.7, u * 4.6);
      for (const side of [0, 1]) { // each goal in the line of the team that defends it: cream, or red and broken
        const x = X(side ? K.W : 0), deep = (side ? NET : -NET) * u * 0.8;
        g.fillStyle = SHADOW;
        g.fillRect(Math.min(x, x + deep), Y(top), Math.abs(deep), K.MOUTH * u);
        g.beginPath(); g.moveTo(x, Y(top)); g.lineTo(x + deep, Y(top)); g.lineTo(x + deep, Y(top + K.MOUTH)); g.lineTo(x, Y(top + K.MOUTH));
        teamStroke(g, u, side);
      }
      scoreLine(g, L, s.score, golden ? 'Golden goal' : clock(s.time - s.t));
      pieces(g, L, P, s.players, true);
      ball(g, L, s.ball);
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) steer(s.players[who], msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && K.press(s, who) === 'kick') ctx.sound.play('bump');
  });

  return { sync: run.sync, stop: run.stop };
}
