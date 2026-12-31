// Mini Golf on the TV: one hole at a time from above, with its walls, the cup and its flag, and every player's
// ball. Everyone putts at once; a player's aim line shows while they pull back. The fewest strokes win.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, PRINT, WOOD, VERMILION, HOT, SHADOW, FONT } from '../../kit/stage.js';
import * as G from './rules.js';
import { HOLES } from './holes.js';

const CLACK_GAP = 0.08; // seconds between two knocking sounds
const HURRY = 10; // seconds: the time bar turns to the accent when this little is left

export default function start(ctx) {
  const P = ctx.players, pos = (id) => P.findIndex((p) => p.id === id);
  const s = G.newGame(P.length, QUICK ? { holes: HOLES.slice(0, 1), limit: 8 } : undefined);
  const aims = P.map(() => null), told = P.map(() => ''); // each player's pull while it lasts, and what their phone knows
  let clackAt = 0;
  const holeLine = () => `${s.holes.length > 1 ? `Hole ${s.hole + 1} of ${s.holes.length}. ` : ''}Pull back and let go to putt.`;

  const run = rounds(ctx, {
    label: 'The mini golf hole from above: its walls, the cup with a flag, and every ball. The bar under it is the time left for this hole. The line above it says what is happening.',
    rounds: 1,
    go: holeLine(),
    tally: (id) => { const n = G.strokesOf(s, pos(id)); return `${n} ${n === 1 ? 'stroke' : 'strokes'}`; },
    stats: (p) => { const who = P.indexOf(p); return { Strokes: s.total[who], 'Holes in one': s.aces[who], 'Holes missed': s.missed[who] }; },
    view: (id) => {
      const who = pos(id), b = s.balls[who];
      return { hole: s.hole + 1, holes: s.holes.length, stage: s.stage, strokes: b.strokes, in: b.in, can: G.canPutt(s, who), last: s.last[who], total: s.total[who] };
    },
    begin() {},
    step(t) {
      const out = G.step(s, STEP, P.map((p) => p.away)); // nobody waits for the ball of a phone that dropped out
      if (out.clack && t - clackAt > CLACK_GAP) { clackAt = t; ctx.sound.play('tick'); }
      for (const who of out.dropped) {
        const n = s.balls[who].strokes;
        run.say.textContent = n === 1 ? `${P[who].name} holes out in one!` : `${P[who].name} is in the cup in ${n}.`;
        ctx.sound.play('pickup');
      }
      if (out.holed && !out.over) {
        const done = s.balls.flatMap((b, who) => (b.in ? [who] : [])), best = Math.min(...done.map((who) => s.last[who]));
        run.say.textContent = `Hole ${s.hole + 1} is done. ${done.length ? `${namesText(done.filter((who) => s.last[who] === best).map((who) => P[who].name))} did best with ${best}.` : 'Nobody got the ball in.'}`;
      }
      if (out.teed) { aims.fill(null); run.say.textContent = holeLine(); ctx.sound.play('start'); }
      if (out.dropped.length || out.holed) run.paintHud();
      P.forEach((p, who) => { // a phone hears when its ball stops, starts or drops, and when the hole changes
        const b = s.balls[who], now = `${s.hole} ${s.stage} ${b.strokes} ${b.in} ${G.canPutt(s, who)}`;
        if (now === told[who]) return;
        told[who] = now;
        run.tell(p.id, out.dropped.includes(who) ? { buzz: 120 } : undefined);
      });
      return out.over ? G.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt, phase) {
      const pad = Math.min(w, hgt) * 0.035, box = inside(w - pad * 2, hgt - pad * 2, G.W / G.H), u = box.w / G.W, x0 = box.x + pad, y0 = box.y + pad;
      const X = (x) => x0 + x * u, Y = (y) => y0 + y * u, edge = Math.max(1.5, u * 0.04), hole = s.holes[s.hole], [cx, cy] = hole.cup;
      const block = ([ax, ay, bx, by]) => [X(ax), Y(ay), (bx - ax) * u, (by - ay) * u];
      const disc = (x, y, r) => { g.beginPath(); g.arc(X(x), Y(y), r * u, 0, Math.PI * 2); };
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.06, y0 + u * 0.08, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, box.h); // the floor is a sheet of card
      g.lineJoin = 'round'; g.lineCap = 'round';

      g.fillStyle = PRINT;
      g.fillRect(X(hole.tee[0] - 0.75), Y(hole.tee[1] - 1.5), 1.5 * u, 3.35 * u); // the tee mat
      if (s.holes.length > 1) { g.font = `${0.9 * u}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(String(s.hole + 1), X(0.25), Y(0.15)); } // the hole's number, printed in the corner
      for (const patch of hole.sand ?? []) { // sand: pale, with a print of dots
        g.fillStyle = PRINT; g.fillRect(...block(patch));
        g.fillStyle = WOOD; g.beginPath();
        for (let row = 0, y = patch[1] + 0.25; y < patch[3] - 0.1; row++, y += 0.4) for (let x = patch[0] + 0.25 + (row % 2) * 0.2; x < patch[2] - 0.1; x += 0.4) { g.moveTo(X(x) + u * 0.05, Y(y)); g.arc(X(x), Y(y), u * 0.05, 0, Math.PI * 2); }
        g.fill();
      }
      g.fillStyle = INK; disc(cx, cy, G.CUP); g.fill(); // the cup
      for (const wall of hole.walls ?? []) g.fillRect(...block(wall));
      g.strokeStyle = INK; g.lineWidth = edge;
      if (hole.gate) { // the gate: a wooden bar, and a broken line round all the room it slides in
        const [ax, ay, bx, by] = hole.gate.box, [dx, dy] = hole.gate.move;
        g.setLineDash([u * 0.1, u * 0.16]);
        g.strokeRect(...block([ax + Math.min(0, dx), ay + Math.min(0, dy), bx + Math.max(0, dx), by + Math.max(0, dy)]));
        g.setLineDash([]);
        g.fillStyle = WOOD; g.beginPath(); g.rect(...block(G.gateOf(hole, s.t))); g.fill(); g.stroke();
      }
      for (const [x, y, r] of hole.bumpers ?? []) { // a bumper: a wooden post with a pale cap
        g.fillStyle = WOOD; disc(x, y, r); g.fill(); g.stroke();
        g.fillStyle = CREAM; disc(x, y, r * 0.4); g.fill(); g.stroke();
      }

      P.forEach((p, who) => { // the way a putt will go while its player pulls back; a longer line is a harder putt
        const aim = aims[who], b = s.balls[who];
        if (!aim || phase !== 'play' || !G.canPutt(s, who)) return;
        const len = Math.hypot(aim[0], aim[1]) || 1, far = 0.6 + Math.min(1, len) * 2.6, tx = b.x + (aim[0] / len) * far, ty = b.y + (aim[1] / len) * far;
        g.lineWidth = u * 0.07; g.setLineDash([u * 0.16, u * 0.16]);
        g.beginPath(); g.moveTo(X(b.x), Y(b.y)); g.lineTo(X(tx), Y(ty)); g.stroke();
        g.setLineDash([]);
        g.fillStyle = INK; disc(tx, ty, 0.11); g.fill();
      });
      s.balls.forEach((b, who) => { if (!b.in) drawToken(g, P[who], X(b.x), Y(b.y), b.r * u, P[who].away ? 0.5 : 1); });

      g.lineWidth = edge; // the flag stands over everything, so the cup is found at a glance
      g.beginPath(); g.moveTo(X(cx), Y(cy)); g.lineTo(X(cx), Y(cy - 1.3)); g.stroke();
      g.fillStyle = VERMILION; g.beginPath(); g.moveTo(X(cx), Y(cy - 1.3)); g.lineTo(X(cx + 0.75), Y(cy - 1.02)); g.lineTo(X(cx), Y(cy - 0.74)); g.closePath(); g.fill(); g.stroke();

      if (s.stage !== 'putt') return;
      g.fillStyle = s.limit - s.t < HURRY ? HOT : CREAM; // the time left for this hole: a bar on the felt under the card that runs down
      g.fillRect(x0, y0 + box.h + pad * 0.35, box.w * Math.max(0, 1 - s.t / s.limit), pad * 0.4);
    },
  });

  ctx.onInput((id, msg) => {
    const who = pos(id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    const pair = (v) => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]);
    if ('aim' in msg) aims[who] = pair(msg.aim) ? msg.aim : null;
    if (!pair(msg.shoot) || run.phase !== 'play') return;
    aims[who] = null;
    if (!G.putt(s, who, msg.shoot[0], msg.shoot[1])) return; // the ball still rolls, or the pull was too short
    ctx.sound.play('bump');
    run.paintHud(); // the phone hears of its stroke with the next step
  });

  return { sync: run.sync, stop: run.stop };
}
