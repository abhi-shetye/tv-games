// Crowd on the TV: thirty or so walkers that all look the same, and four lamp posts. Nobody's piece is drawn
// while the round is on, except for a player who is out; when the round is over every player's walker wears its piece.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, HOT, FONT } from '../../kit/stage.js';
import * as C from './rules.js';

const CHALK = 'rgba(246, 239, 221, .45)';
const SHOW = 2; // seconds the arrow of a point stays on the screen

export default function start(ctx) {
  const P = ctx.players, seat = (id) => P.findIndex((p) => p.id === id);
  let s = null;

  const run = rounds(ctx, {
    label: 'The crowd: walkers that all look the same, and four lamp posts. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Find your walker, then touch all four lamp posts.',
    out: (id) => !!s && !s.players[seat(id)].alive,
    view: (id) => { const me = s?.players[seat(id)]; return { alive: !!me?.alive, got: me ? me.got.map(Number) : [0, 0, 0, 0] }; },
    begin() { s = C.newRound(P.length, QUICK); },
    step() {
      P.forEach((p, who) => { if (p.away) C.steer(s, who, 0, 0); }); // a phone that dropped out: its walker stands still
      const { touched, done } = C.step(s, STEP);
      for (const [who] of touched) run.tell(P[who].id, { buzz: 60 }); // a lamp post: that phone hears of it, and nobody else
      return done ? C.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, C.W / C.H), u = box.w / C.W, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      const disc = (x, y, r) => { g.beginPath(); g.arc(X(x), Y(y), r * u, 0, Math.PI * 2); };
      const open = phase === 'pause' || phase === 'over'; // the round is over: every piece is shown
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.05); g.strokeRect(box.x, box.y, box.w, box.h); // the square is the felt itself, with a chalk line round it
      if (phase === 'play' && s.limit - s.t < 10) { // the last seconds, counted down on the ground
        g.fillStyle = CHALK; g.font = `${u * 2.4}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(Math.ceil(s.limit - s.t)), X(C.W / 2), Y(C.H / 2));
      }
      for (const [x, y] of C.POSTS) { // a lamp post: its lamp is the accent, and a broken chalk ring shows how near counts as a touch
        g.strokeStyle = CHALK; g.lineWidth = Math.max(1.5, u * 0.03); g.setLineDash([u * 0.14, u * 0.14]);
        disc(x, y, C.TOUCH); g.stroke(); g.setLineDash([]);
        g.fillStyle = INK; disc(x, y, C.POST_R * 1.3); g.fill();
        g.fillStyle = HOT; disc(x, y, C.POST_R * 0.8); g.fill();
      }
      if (s.shot && s.t - s.shot.t < SHOW) { // the last point: an arrow from the walker who pointed to the one pointed at
        const a = s.walkers[s.shot.from], b = s.walkers[s.shot.at], turn = Math.atan2(b.y - a.y, b.x - a.x);
        const tx = b.x - Math.cos(turn) * C.R * 1.3, ty = b.y - Math.sin(turn) * C.R * 1.3;
        g.strokeStyle = CREAM; g.lineWidth = Math.max(3, u * 0.1);
        g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(tx), Y(ty));
        for (const side of [-0.5, 0.5]) { g.moveTo(X(tx), Y(ty)); g.lineTo(X(tx - Math.cos(turn + side) * 0.45), Y(ty - Math.sin(turn + side) * 0.45)); }
        g.stroke();
      }
      for (const wk of s.walkers) {
        const found = wk.who >= 0 && !s.players[wk.who].alive;
        if (wk.who >= 0 && (open || found)) { drawToken(g, P[wk.who], X(wk.x), Y(wk.y), C.R * u, found ? 0.45 : 1); continue; }
        g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.04); // a walker: a cream disc with an ink nose that shows the way it faces
        disc(wk.x, wk.y, C.R); g.fill(); g.stroke();
        g.fillStyle = INK; disc(wk.x + Math.cos(wk.a) * C.R * 0.6, wk.y + Math.sin(wk.a) * C.R * 0.6, C.R * 0.3); g.fill();
      }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) C.steer(s, who, msg.s[0], msg.s[1]);
    if (!msg.a || run.phase !== 'play') return;
    const shot = C.point(s, who);
    if (!shot) return;
    if (shot.at < 0) { run.tell(id, { miss: 1 }); return; }
    const name = P[who].name, hit = P[shot.hit]?.name;
    run.say.textContent = hit ? `${name} pointed out ${hit}. ${hit} is out.` : `${name} pointed at a stranger. ${name} is out.`;
    ctx.sound.play('out');
    run.paintHud();
    run.tell(P[shot.out].id, { buzz: 200 });
    if (hit) run.tell(id, { hit, buzz: 60 });
  });

  return { sync: run.sync, stop: run.stop };
}
