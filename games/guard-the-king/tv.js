// Guard the King on the TV: a walled floor, a king with a crown for each team, and the guards who bump and shove.
// Above the floor: each team's king, and the time left in the round as a bar between them.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, WOOD, HOT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as G from './rules.js';

const LIMIT = QUICK ? 8 : G.LIMIT; // seconds in a round

// A crown with its base at (x, y), k wide: three points and a band.
function crown(g, x, y, k) {
  g.beginPath();
  g.moveTo(x - k / 2, y); g.lineTo(x - k / 2, y - k * 0.55); g.lineTo(x - k / 4, y - k * 0.28); g.lineTo(x, y - k * 0.7);
  g.lineTo(x + k / 4, y - k * 0.28); g.lineTo(x + k / 2, y - k * 0.55); g.lineTo(x + k / 2, y);
  g.closePath();
  g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, k * 0.09); g.lineJoin = 'round';
  g.fill(); g.stroke();
}

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, bumpAt = 0, buzzAt = [];

  const run = rounds(ctx, {
    label: 'A walled floor with every player\'s piece on it; each team\'s king wears a crown. Above it are the two kings and the time left as a bar. The line above it says what is happening.',
    rounds: QUICK ? 1 : 5,
    get go() { return `${P[s.kings[0]].name} and ${P[s.kings[1]].name} are the kings. Guards, touch the other king!`; },
    view: (id) => {
      const who = seat(id), side = sides[who];
      return { side, mates: matesOf(P, sides, who), role: G.roleOf(s, who), king: P[s.kings[side]].name, their: P[s.kings[1 - side]].name,
        won: !s.over ? null : s.winners.length !== 1 ? -1 : s.winners[0] };
    },
    begin(round) { s = G.newRound(sides, round, LIMIT); bumpAt = 0; buzzAt = P.map(() => -9); },
    step(t) {
      P.forEach((p, who) => { if (p.away) G.move(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = G.step(s, STEP);
      if (ev.bumps.length && t - bumpAt > 0.08) { bumpAt = t; ctx.sound.play('bump'); }
      for (const who of ev.bumps.flat()) if (t - buzzAt[who] > 0.25) { buzzAt[who] = t; run.tell(P[who].id, { buzz: 30 }); }
      if (!s.over) return null;
      const how = ev.touched.length ? `${ev.touched.map(([guard, king]) => `${P[guard].name} touched ${P[king].name}`).join(', and ')}.` : 'Time is up: no king was touched.';
      ev.touched.forEach(([, king]) => run.tell(P[king].id, { buzz: 200 }));
      queueMicrotask(() => { run.say.textContent = `${how} ${run.say.textContent}`; }); // rounds() says which team takes the round; this adds how
      return G.order(s).map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      const [x0, y0, x1, y1] = G.FLOOR, left = Math.max(0, 1 - s.t / s.limit);
      for (const [colour, wide] of [[INK, 0.34], [WOOD, 0.22]]) { // the wall: wood with an ink edge, round the felt
        g.strokeStyle = colour; g.lineWidth = wide * u;
        g.strokeRect(X(x0 - 0.17), Y(y0 - 0.17), (x1 - x0 + 0.34) * u, (y1 - y0 + 0.34) * u);
      }
      g.fillStyle = INK; g.fillRect(X(3), Y(0.42), 10 * u, 0.5 * u); // the time left: a bar that runs out toward the middle
      g.fillStyle = CREAM; g.fillRect(X(8 - 5 * left) + u * 0.06, Y(0.42) + u * 0.06, Math.max(0, 10 * left * u - u * 0.12), 0.38 * u);
      s.kings.forEach((who, side) => { // each team's king, at its end of the bar
        const x = X(side ? 14.6 : 1.4), y = Y(0.75), r = 0.3 * u;
        drawBand(g, side, x, y, r);
        drawToken(g, P[who], x, y, r);
        crown(g, x + (side ? -1 : 1) * r * 2.6, y + r * 0.6, r * 1.8);
      });
      s.men.forEach((m, who) => {
        const x = X(m.x), y = Y(m.y), r = (m.r / 1.5) * u, a = P[who].away ? 0.5 : 1, flash = 0.3 - (s.t - m.dashAt); // the band's rim is where the discs bump
        drawBand(g, m.side, x, y, r, a);
        drawToken(g, P[who], x, y, r, a);
        if (m.king) crown(g, x, y - m.r * u * 1.05, m.r * u * 1.5);
        if (flash <= 0) return;
        g.globalAlpha = flash / 0.3; g.strokeStyle = CREAM; g.lineWidth = Math.max(2, u * 0.06); // a dash: a ring that opens
        g.beginPath(); g.arc(x, y, m.r * u * (1.2 + (0.3 - flash) * 3), 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) G.move(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && G.shove(s, who)) { ctx.sound.play('skid'); run.tell(id, { cool: G.DASH_WAIT }); }
  });

  return { sync: run.sync, stop: run.stop };
}
