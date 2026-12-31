// Kabaddi on the TV: the court with a team in each half, a bench at each end for the players who are out, and
// the raider's breath as a bar along the top. The teams raid in turn; the team with more points wins the match.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, WOOD, PRINT, VERMILION, HOT, SHADOW, FONT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as K from './rules.js';

const SHORT = QUICK ? { raids: 1, breath: 4, pause: 0.5 } : {}; // the test table: one raid each, 4 s of breath
const points = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const names = (list) => namesText(list.map((who) => P[who].name));
  let s = null, won = null, held = false; // won: the side that won the match, -1 for a draw
  const raidOf = () => `${P[s.raider].name} raids for the ${TEAMS[s.men[s.raider].side]}`;

  function endLine(end) {
    const who = P[end.raider].name;
    const line = end.kind === 'caught' ? `${who} ran out of breath and is out. A point for the ${TEAMS[1 - end.side]}.`
      : end.kind === 'empty' ? `${who} did not cross the line.`
        : end.out.length ? `${who} is home. ${names(end.out)} ${end.out.length > 1 ? 'are' : 'is'} out: ${points(end.out.length)}.`
          : `${who} is home and touched nobody.`;
    return end.wiped < 0 ? line : `${line} The ${TEAMS[end.wiped]} has nobody left: 2 more points, and everyone is back.`;
  }

  const run = rounds(ctx, {
    label: 'The kabaddi court: a team in each half, the players who are out on a bench at each end, and the raider\'s breath as a bar along the top. The line above it says what is happening.',
    rounds: 1,
    get go() { return `${raidOf()}. Touch them and get home!`; },
    out: (id) => s.men[seat(id)].out,
    tally: (id) => points(s.score[sides[seat(id)]]),
    stats: (p) => { const m = s.men[seat(p.id)]; return { Points: m.pts, Raids: m.raids, 'Team points': s.score[m.side] }; },
    view: (id) => {
      const who = seat(id), m = s.men[who];
      return { side: m.side, mates: matesOf(P, sides, who), role: K.roleOf(s, who), raider: P[s.raider].name, need: K.needOf(s), touched: m.touched, held: s.held, score: s.score, won };
    },
    begin() { s = K.newGame(sides, SHORT); won = null; held = false; },
    step() {
      P.forEach((p, who) => { if (p.away) K.move(s, who, 0, 0); }); // a phone that dropped out stands still
      const raider = s.raider, ev = K.step(s, STEP, (who) => P[who].away);
      if (ev.began) ctx.sound.play('start');
      ev.missed.forEach((who) => run.tell(P[who].id, { cool: K.MISS_WAIT })); // a grab at the air: that phone shows the wait
      if (ev.touched.length) {
        run.say.textContent = `${P[raider].name} touched ${names(ev.touched)}.`;
        ctx.sound.play('bump');
        ev.touched.forEach((who) => run.tell(P[who].id, { buzz: 80 }));
      }
      if (s.held !== held) {
        held = s.held;
        if (held) { run.say.textContent = `${P[raider].name} is held!`; ctx.sound.play('skid'); }
        run.tell(P[raider].id, held ? { buzz: 120 } : undefined);
      }
      const end = ev.end;
      if (!end) return null;
      ctx.sound.play(end.kind === 'caught' ? 'out' : end.out.length ? 'pickup' : 'tick');
      if (!s.over) {
        run.say.textContent = `${endLine(end)} Raid ${s.raid} of ${s.raids * 2}: ${raidOf()}.`;
        run.paintHud();
        P.forEach((p, who) => run.tell(p.id, end.out.includes(who) ? { buzz: 200 } : undefined)); // everyone has a new job
        return null;
      }
      won = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
      const line = `${endLine(end)} ${won < 0 ? `A draw, ${s.score[0]} all.` : `The ${TEAMS[won]} wins, ${s.score[won]} to ${s.score[1 - won]}.`}`;
      queueMicrotask(() => { run.say.textContent = line; }); // rounds() says which team wins; this line adds the last raid and the score
      return K.order(s).map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      const [x0, y0, x1, y1] = K.COURT, R = s.men[s.raider], line = Math.max(2, u * 0.07);
      g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = line; // a bench at each end
      for (const bx of [0.2, 14.7]) { g.beginPath(); g.roundRect(X(bx), Y(y0), 1.1 * u, (y1 - y0) * u, u * 0.12); g.fill(); g.stroke(); }
      g.fillStyle = SHADOW; g.fillRect(X(x0) + u * 0.08, Y(y0) + u * 0.1, (x1 - x0) * u, (y1 - y0) * u); // the court: card stock
      g.fillStyle = CREAM; g.fillRect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u);
      g.strokeStyle = PRINT; g.lineWidth = line * 0.7; // a pale line across each half, as on a real court
      g.beginPath();
      for (const lx of [K.LINE - 2.6, K.LINE + 2.6]) { g.moveTo(X(lx), Y(y0)); g.lineTo(X(lx), Y(y1)); }
      g.stroke();
      g.strokeStyle = INK; g.lineWidth = line; // its edge and the middle line
      g.strokeRect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u);
      g.beginPath(); g.moveTo(X(K.LINE), Y(y0)); g.lineTo(X(K.LINE), Y(y1)); g.stroke();

      g.font = `${u * 0.8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; // each team's points, above its bench
      g.fillStyle = CREAM; g.fillText(String(s.score[0]), X(0.75), Y(0.68));
      g.fillStyle = HOT; g.fillText(String(s.score[1]), X(15.25), Y(0.68));
      const bx = 2.7, bw = 10.6, left = Math.max(0, s.breath / s.full); // the breath: the raider's piece, and a bar that runs out
      g.fillStyle = INK; g.fillRect(X(bx) - line, Y(0.4) - line, bw * u + line * 2, 0.5 * u + line * 2);
      g.fillStyle = PRINT; g.fillRect(X(bx), Y(0.4), bw * u, 0.5 * u);
      g.fillStyle = VERMILION; g.fillRect(X(bx), Y(0.4), bw * u * left, 0.5 * u);
      drawToken(g, P[s.raider], X(2.05), Y(0.65), 0.36 * u);

      g.strokeStyle = INK; g.lineWidth = u * 0.16; // a grab: the arms go out toward the raider, and reach them when it holds
      s.men.forEach((m, who) => {
        if (m.out || m.grabUntil <= s.t) return;
        const d = Math.hypot(R.x - m.x, R.y - m.y) || 1, far = K.holds(s, who) ? d : m.r + K.REACH;
        g.beginPath(); g.moveTo(X(m.x), Y(m.y)); g.lineTo(X(m.x + ((R.x - m.x) / d) * far), Y(m.y + ((R.y - m.y) / d) * far)); g.stroke();
      });
      s.men.forEach((m, who) => {
        const x = X(m.x), y = Y(m.y), r = (m.r / 1.5) * u, a = m.out ? 0.45 : P[who].away ? 0.5 : 1; // the band's rim is where a player touches
        drawBand(g, m.side, x, y, r, a);
        drawToken(g, P[who], x, y, r, a);
        if (!m.touched) return;
        const cx = x + r * 1.1, cy = y - r * 1.1, k = r * 0.24; // touched: a cross on the shoulder
        g.fillStyle = VERMILION; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * 0.12);
        g.beginPath(); g.arc(cx, cy, r * 0.55, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = CREAM; g.lineWidth = r * 0.2;
        g.beginPath(); g.moveTo(cx - k, cy - k); g.lineTo(cx + k, cy + k); g.moveTo(cx + k, cy - k); g.lineTo(cx - k, cy + k); g.stroke();
      });
      if (R.out) return;
      const x = X(R.x), y = Y(R.y), r = R.r * u; // the raider: a pointer over the head, and a ring while held
      g.fillStyle = VERMILION; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.04);
      g.beginPath(); g.moveTo(x - r * 0.5, y - r * 1.9); g.lineTo(x + r * 0.5, y - r * 1.9); g.lineTo(x, y - r * 1.15); g.closePath(); g.fill(); g.stroke();
      if (s.held) { g.lineWidth = u * 0.1; g.beginPath(); g.arc(x, y, r * 1.2, 0, Math.PI * 2); g.stroke(); }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) K.move(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && K.grab(s, who)) ctx.sound.play('tick');
  });

  return { sync: run.sync, stop: run.stop };
}
