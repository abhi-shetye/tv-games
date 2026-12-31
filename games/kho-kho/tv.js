// Kho Kho on the TV: the court with the chasing team's row of seats across the middle, the chaser and the runners.
// Above the court: each team's tags, the seconds left in the innings, and the runners who wait for their turn.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, PRINT, VERMILION, HOT, SHADOW, FONT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as K from './rules.js';

const SHORT = QUICK ? { inning: 4, pause: 0.5 } : {}; // the test table: two innings of 4 s
const tags = (n) => `${n} ${n === 1 ? 'tag' : 'tags'}`;

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, won = null; // won: the side that won the match, -1 for a draw

  const run = rounds(ctx, {
    label: 'The kho kho court: the chasing team sits in a row across the middle and one of its players chases; up to three runners of the other team keep away. Above it are each team\'s tags and the seconds left. The line above it says what is happening.',
    rounds: 1,
    get go() { return `The ${TEAMS[s.chasing]} chases, ${P[s.chaser].name} first. Runners, keep away!`; },
    out: (id) => ['tagged', 'wait'].includes(s.men[seat(id)].role),
    tally: (id) => tags(s.score[sides[seat(id)]]),
    stats: (p) => { const m = s.men[seat(p.id)]; return { Tags: m.tags, Khos: m.khos, 'Team tags': s.score[m.side] }; },
    view: (id) => { const who = seat(id), m = s.men[who]; return { side: m.side, mates: matesOf(P, sides, who), role: m.role, rest: s.wait > 0, score: s.score, won }; },
    begin() { s = K.newGame(sides, SHORT); won = null; },
    step() {
      P.forEach((p, who) => { if (p.away) K.move(s, who, 0, 0); }); // a phone that dropped out stands still
      const chaser = s.chaser, ev = K.step(s, STEP);
      if (ev.began) { run.say.textContent = `The ${TEAMS[s.chasing]} chases, ${P[s.chaser].name} first. Go!`; ctx.sound.play('start'); run.tellAll(); }
      if (ev.tagged.length) { run.say.textContent = `${P[chaser].name} tagged ${namesText(ev.tagged.map((who) => P[who].name))}.`; ctx.sound.play('out'); }
      if (ev.swapped) run.say.textContent = `Half time: ${tags(s.score[0])} for the ${TEAMS[0]}. Now the ${TEAMS[1]} chases.`;
      if (ev.tagged.length || ev.swapped) run.paintHud();
      if (ev.entered || ev.swapped) P.forEach((p, who) => run.tell(p.id, ev.tagged.includes(who) ? { buzz: 200 } : undefined)); // everyone has a new job
      else ev.tagged.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
      if (!s.over) return null;
      won = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
      const line = won < 0 ? `A draw: ${tags(s.score[0])} each.` : `The ${TEAMS[won]} wins, ${tags(s.score[won])} to ${s.score[1 - won]}.`;
      queueMicrotask(() => { run.say.textContent = line; }); // rounds() says which team wins; this line adds the score
      return K.order(s).map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      const [x0, y0, x1, y1] = K.COURT, [rx0, ry, rx1] = K.ROW, C = s.men[s.chaser];
      g.fillStyle = SHADOW; g.fillRect(X(x0) + u * 0.08, Y(y0) + u * 0.1, (x1 - x0) * u, (y1 - y0) * u); // the court: card stock
      g.fillStyle = CREAM; g.fillRect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u);
      g.fillStyle = PRINT; g.fillRect(X(rx0), Y(ry) - u * 0.1, (rx1 - rx0) * u, u * 0.2); // the lane, and a square under every seat
      for (const m of s.men) if (m.role === 'seat') g.fillRect(X(m.x - m.r * 1.15), Y(m.y - m.r * 1.15), m.r * 2.3 * u, m.r * 2.3 * u);
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.07);
      g.strokeRect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u);

      g.font = `${u * 0.8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; // each team's tags at its end, and the seconds left
      g.fillStyle = HOT; g.fillText(String(s.score[1]), X(14.9), Y(0.68));
      g.fillStyle = CREAM; g.fillText(String(s.score[0]), X(1.1), Y(0.68));
      g.fillText(`${Math.ceil(Math.max(0, s.clock))} s`, X(8), Y(0.68));

      const to = phase === 'play' && s.wait <= 0 && s.t >= s.khoAt ? K.khoMate(s) : -1;
      s.men.forEach((m, who) => {
        const x = X(m.x), y = Y(m.y), r = (m.r / 1.5) * u, a = m.role === 'tagged' || m.role === 'wait' || P[who].away ? 0.5 : 1; // the band's rim is where a player touches
        drawBand(g, m.side, x, y, r, a);
        drawToken(g, P[who], x, y, r, a);
        g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.05);
        if (m.role === 'run' && s.t < m.safe) { g.setLineDash([u * 0.12, u * 0.12]); g.beginPath(); g.arc(x, y, m.r * u * 1.25, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); } // just in: cannot be tagged yet
        if (who !== to) return;
        g.strokeStyle = VERMILION; g.lineWidth = u * 0.09; // a Kho would go to this team-mate now
        g.beginPath(); g.arc(x, y, m.r * u * 1.2, 0, Math.PI * 2); g.stroke();
      });
      const x = X(C.x), y = Y(C.y), r = C.r * u; // the chaser: a pointer over the head, and a ring during the burst after a Kho
      g.fillStyle = VERMILION; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.04);
      g.beginPath(); g.moveTo(x - r * 0.5, y - r * 1.9); g.lineTo(x + r * 0.5, y - r * 1.9); g.lineTo(x, y - r * 1.15); g.closePath(); g.fill(); g.stroke();
      if (s.t < C.burst) { g.lineWidth = u * 0.08; g.beginPath(); g.arc(x, y, r * 1.2, 0, Math.PI * 2); g.stroke(); }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) K.move(s, who, msg.s[0], msg.s[1]);
    if (!msg.a || run.phase !== 'play' || !K.kho(s, who)) return;
    run.say.textContent = `Kho! ${P[s.chaser].name} chases.`;
    ctx.sound.play('pickup');
    run.tell(id);
    run.tell(P[s.chaser].id, { buzz: 150 });
  });

  return { sync: run.sync, stop: run.stop };
}
