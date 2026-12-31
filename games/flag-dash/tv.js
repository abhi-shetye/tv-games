// Flag Dash on the TV: the field from above, a base circle with a flag at each end and wall blocks for cover.
// Two teams; the stick runs and the button is a short dash. Take the other flag and bring it home. One match.
import { QUICK } from '../../kit/pieces.js';
import { rounds, STEP, CREAM, INK, WOOD, HOT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as F from './rules.js';
import { layout, chalk, teamStroke, block, clock, scoreLine, piece, TINT } from './floor.js';

// A flag on its pole, the foot at (x, y) and k pixels high. The Cream team's is a cream pennant; the Red team's
// is red with a forked end, so the two differ by more than colour.
function flag(g, x, y, k, side) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - k); // the pole: wood with an ink edge, so it shows on the felt
  g.strokeStyle = INK; g.lineWidth = Math.max(3, k * 0.16); g.stroke();
  g.strokeStyle = WOOD; g.lineWidth = Math.max(1.5, k * 0.08); g.stroke();
  g.strokeStyle = INK;
  g.beginPath(); g.moveTo(x, y - k);
  if (side) { g.lineTo(x + k * 0.8, y - k); g.lineTo(x + k * 0.55, y - k * 0.75); g.lineTo(x + k * 0.8, y - k * 0.5); }
  else g.lineTo(x + k * 0.8, y - k * 0.75);
  g.lineTo(x, y - k * 0.5); g.closePath();
  g.fillStyle = side ? HOT : CREAM; g.lineWidth = Math.max(1.5, k * 0.06);
  g.fill(); g.stroke();
}

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const told = new Map(); // what each phone was last told, so a phone hears only of a change
  let s = null;
  const note = (who) => `${s.men[who].held > 0}${s.carrier[1 - sides[who]] === who}${s.score}`;

  const run = rounds(ctx, {
    label: 'The field from above: a base circle with a flag at each end, wall blocks, and the players. The line above it says what is happening.',
    rounds: 1,
    go: 'Go! Take the other flag and bring it to your base.',
    tally: (id) => { const n = s.score[sides[seat(id)]]; return `${n} ${n === 1 ? 'flag' : 'flags'}`; },
    stats: (p) => ({ Captures: s.men[seat(p.id)].caps, Tags: s.men[seat(p.id)].tags }),
    view: (id) => { const who = seat(id); return { side: sides[who], mates: matesOf(P, sides, who), score: s.score, held: s.men[who].held > 0, flag: s.carrier[1 - sides[who]] === who }; },
    begin() { s = F.newMatch(sides, QUICK ? 1 : F.GOAL, QUICK ? 8 : F.TIME); },
    step() {
      P.forEach((p, who) => { if (p.away) { F.stick(s, who, 0, 0); F.letGo(s, who); } }); // a phone that dropped out stands still, without the flag
      const e = F.step(s, STEP);
      for (const who of e.took) { run.say.textContent = `${P[who].name} has the ${TEAMS[1 - sides[who]]}'s flag.`; ctx.sound.play('pickup'); }
      for (const [who, by] of e.tagged) { run.say.textContent = `${P[by].name} tagged ${P[who].name}.`; ctx.sound.play('out'); }
      for (const who of e.scored) {
        run.say.textContent = `${P[who].name} brings the flag home. ${TEAMS[0]} ${s.score[0]}, ${TEAMS[1]} ${s.score[1]}.`;
        ctx.sound.play('burst');
        run.paintHud();
      }
      P.forEach((p, who) => {
        if (told.get(p.id) === note(who)) return;
        told.set(p.id, note(who));
        run.tell(p.id, e.tagged.some(([hit]) => hit === who) ? { buzz: 200 } : undefined);
      });
      return F.over(s) ? F.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const L = layout(w, hgt), { u, X, Y } = L;
      chalk(g, L);
      g.setLineDash([u * 0.3, u * 0.3]); // the halfway line: over it you can be tagged
      g.beginPath(); g.moveTo(X(F.W / 2), Y(0)); g.lineTo(X(F.W / 2), Y(F.H)); g.stroke();
      for (const side of [0, 1]) { // each base in its team's own line
        const [x, y] = F.baseOf(side);
        g.beginPath(); g.arc(X(x), Y(y), F.BASE * u, 0, Math.PI * 2);
        g.fillStyle = TINT; g.fill();
        teamStroke(g, u, side);
      }
      for (const wall of F.WALLS) block(g, L, wall, WOOD);
      s.men.forEach((b, who) => piece(g, L, P[who], b, P[who].away || b.held > 0 ? 0.45 : 1));
      for (const side of [0, 1]) { // a flag stands in its base, or rides on the shoulder of whoever carries it
        const b = s.men[s.carrier[side]], [x, y] = F.baseOf(side);
        if (b) flag(g, X(b.x + b.r * 0.5), Y(b.y - b.r * 0.2), u * 0.95, side);
        else flag(g, X(x), Y(y + 0.45), u * 0.95, side);
      }
      scoreLine(g, L, s.score, clock(s.time - s.t));
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) F.stick(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && F.dash(s, who)) { ctx.sound.play('skid'); run.tell(id, { cool: F.DASH_WAIT }); }
  });

  return { sync: run.sync, stop: run.stop };
}
