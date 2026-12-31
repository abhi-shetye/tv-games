// Hold the Hill on the TV: a walled floor with three hills, and the two teams' discs that bump and shove for them.
// Above the floor each team's points run toward the middle as a bar, with the seconds left between them.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, WOOD, PRINT, HOT, FONT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as H from './rules.js';

const SHORT = QUICK ? { target: 12, limit: 8 } : {}; // the test table: first to 12, or 8 s
const points = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const away = (who) => P[who].away;
  let s = null, won = null, bumpAt = 0, saidAt = 0, said = '', second = 0; // won: the side that won the match, -1 for a draw
  let buzzAt = [];

  const run = rounds(ctx, {
    label: 'A walled floor with three hills, drawn as circles, and every player\'s piece. Above it each team\'s points grow as a bar toward the middle, with the seconds left between them. The line above it says what is happening.',
    rounds: 1,
    get go() { return `Hold the hills! A hill is yours while more of you than of them stand in it. First to ${s.target} points.`; },
    tally: (id) => points(H.points(s)[sides[seat(id)]]),
    stats: (p) => { const m = s.men[seat(p.id)]; return { Points: H.points(s)[m.side], 'Time on a hill': `${Math.round(m.held)} s` }; },
    view: (id) => ({ side: sides[seat(id)], mates: matesOf(P, sides, seat(id)), score: H.points(s), won }),
    begin() { s = H.newGame(sides, SHORT); won = null; bumpAt = saidAt = second = 0; said = ''; buzzAt = P.map(() => -9); },
    step(t) {
      P.forEach((p, who) => { if (p.away) H.move(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = H.step(s, STEP, away);
      if (ev.bumps.length && t - bumpAt > 0.08) { bumpAt = t; ctx.sound.play('bump'); }
      for (const who of ev.bumps.flat()) if (t - buzzAt[who] > 0.25) { buzzAt[who] = t; run.tell(P[who].id, { buzz: 30 }); }
      if (ev.took.length) ctx.sound.play('pickup');
      const own = [0, 1].map((side) => s.owner.filter((o) => o === side).length);
      const line = own[0] + own[1] ? `The ${TEAMS[0]} holds ${own[0]}, the ${TEAMS[1]} holds ${own[1]}.` : 'Nobody holds a hill.';
      if (line !== said && t - saidAt >= 1) { said = line; saidAt = t; run.say.textContent = line; } // at most once a second: hills change hands fast
      if (Math.floor(t) !== second) { second = Math.floor(t); run.paintHud(); }
      if (!s.over) return null;
      const [cream, red] = H.points(s);
      won = cream === red ? -1 : cream > red ? 0 : 1;
      const end = won < 0 ? `A draw, ${cream} all.` : `The ${TEAMS[won]} wins, ${Math.max(cream, red)} to ${Math.min(cream, red)}.`;
      queueMicrotask(() => { run.say.textContent = end; }); // rounds() says which team wins; this line adds the score
      return H.order(s).map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt) {
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      const [x0, y0, x1, y1] = H.FLOOR, edge = Math.max(2, u * 0.06), [cream, red] = H.points(s);
      for (const [colour, wide] of [[INK, 0.34], [WOOD, 0.22]]) { // the wall: wood with an ink edge, round the felt
        g.strokeStyle = colour; g.lineWidth = wide * u;
        g.strokeRect(X(x0 - 0.17), Y(y0 - 0.17), (x1 - x0 + 0.34) * u, (y1 - y0 + 0.34) * u);
      }
      H.HILLS.forEach((hill, k) => { // a hill: pale while nobody owns it; cream with a whole rim, or red with a broken rim
        const owner = s.owner[k];
        g.fillStyle = owner < 0 ? PRINT : owner ? HOT : CREAM;
        g.globalAlpha = owner < 0 ? 0.55 : 1;
        g.beginPath(); g.arc(X(hill.x), Y(hill.y), H.HILL * u, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = INK; g.lineWidth = edge * 1.5;
        g.setLineDash(owner === 1 ? [u * 0.3, u * 0.2] : owner < 0 ? [u * 0.06, u * 0.2] : []);
        g.stroke();
        g.setLineDash([]);
      });

      const mid = 8, bar = 5, top = 0.42, tall = 0.5; // the points: a bar for each team, from its end toward the middle
      g.lineWidth = edge;
      for (const side of [0, 1]) {
        const way = side ? -1 : 1, from = mid - way * (bar + 0.9), len = bar * Math.min(1, s.score[side] / s.target);
        g.fillStyle = INK; g.fillRect(X(Math.min(from, from + way * bar)), Y(top), bar * u, tall * u);
        g.fillStyle = g.strokeStyle = side ? HOT : CREAM;
        g.fillRect(X(Math.min(from, from + way * len)), Y(top), len * u, tall * u);
        if (side) g.setLineDash([u * 0.3, u * 0.2]); // the Red team's bar has a broken edge, as its bands have
        g.strokeRect(X(Math.min(from, from + way * bar)), Y(top), bar * u, tall * u);
        g.setLineDash([]);
      }
      g.font = `${u * 0.8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = HOT; g.fillText(String(red), X(15), Y(0.68));
      g.fillStyle = CREAM; g.fillText(String(cream), X(1), Y(0.68));
      g.font = `${u * 0.55}px ${FONT}`;
      g.fillText(String(Math.ceil(Math.max(0, s.limit - s.t))), X(mid), Y(0.68)); // the seconds left

      s.men.forEach((m, who) => {
        const x = X(m.x), y = Y(m.y), r = (m.r / 1.5) * u, a = P[who].away ? 0.5 : 1, flash = 0.3 - (s.t - m.dashAt); // the band's rim is where the discs bump
        drawBand(g, m.side, x, y, r, a);
        drawToken(g, P[who], x, y, r, a);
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
    if (Array.isArray(msg.s)) H.move(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && H.shove(s, who)) { ctx.sound.play('skid'); run.tell(id, { cool: H.DASH_WAIT }); }
  });

  return { sync: run.sync, stop: run.stop };
}
