// Statues on the TV: a lane up the screen for every player and a watcher at the far end. Run while it looks
// away; whoever it sees moving goes back to the start. The first ones home take the round.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, WOOD, HOT } from '../../kit/stage.js';
import * as R from './rules.js';

const LIMIT = QUICK ? 8 : R.LIMIT; // seconds a round lasts at most
const START_Y = 8.2, HOME_Y = 3.1; // units from the top: the middle of a piece at the start, and at home
const HEAD_Y = 1.35, HEAD = 1; // units: the middle of the watcher's head from the top, and its radius
const CHALK = 'rgba(246, 239, 221, .4)'; // chalk lines on the felt

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const names = (list) => (list.length > 3 ? `${list.length} players` : namesText(list.map((who) => P[who].name)));
  let s = null;

  const run = rounds(ctx, {
    label: 'The lanes with the runners, and the watcher at the far end. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Run while the watcher looks away.',
    view: (id) => { const r = s?.runners[seat(id)]; return { home: !!r?.home, caught: !!r?.caught }; },
    begin() {
      const old = s?.runners;
      s = R.newRound(P.length, LIMIT);
      old?.forEach((r, who) => R.hold(s, who, r.on ? 1 : 0)); // a button that is held over the count still counts at "Go"
    },
    step() {
      P.forEach((p, who) => { if (p.away) R.hold(s, who, 0); }); // a phone that dropped out stands still
      const e = R.step(s, STEP);
      if (e.eye === 'warn') ctx.sound.play('tick');
      if (e.eye === 'watch') { ctx.sound.play('bump'); run.say.textContent = 'Stand still! The watcher is looking.'; }
      if (e.eye === 'away') run.say.textContent = 'Run! The watcher looks away.';
      e.free.forEach((who) => run.tell(P[who].id));
      if (e.back.length) {
        run.say.textContent = `${names(e.back)} ${e.back.length > 1 ? 'go' : 'goes'} back to the start.`;
        ctx.sound.play('out');
        e.back.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
      }
      if (e.home.length) {
        run.say.textContent = `${names(e.home)} ${e.home.length > 1 ? 'are' : 'is'} home.`;
        ctx.sound.play('pickup');
        e.home.forEach((who) => run.tell(P[who].id, { buzz: 120 }));
      }
      return R.over(s) ? R.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, n = P.length;
      const lane = Math.min(15 / n, 2.4), x0 = 8 - (lane * n) / 2; // units: 16 lanes still leave a piece 0.39 across
      const r = Math.min(0.6, lane * 0.42) * u;
      const X = (v) => box.x + v * u, Y = (v) => box.y + v * u;

      g.strokeStyle = CHALK;
      g.lineWidth = Math.max(1, u * 0.03);
      g.beginPath();
      for (let i = 0; i <= n; i++) { g.moveTo(X(x0 + i * lane), Y(HOME_Y + 0.75)); g.lineTo(X(x0 + i * lane), Y(8.9)); }
      g.moveTo(X(x0), Y(START_Y - 0.8)); g.lineTo(X(x0 + n * lane), Y(START_Y - 0.8)); // the start line
      g.stroke();
      const sq = 0.2 * u, end = X(x0 + n * lane); // the home line: two rows of cream and ink squares
      for (let x = X(x0), k = 0; x < end - 0.5; x += sq, k++) for (let c = 0; c < 2; c++) { g.fillStyle = (k + c) % 2 ? INK : CREAM; g.fillRect(x, Y(HOME_Y + 0.75) + c * sq, Math.min(sq, end - x), sq); }

      // The watcher: the back of its head while it looks away, and a face that comes round as it turns.
      const hx = X(8), hy = Y(HEAD_Y), hr = HEAD * u;
      const turn = s.eye === 'watch' ? 1 : s.eye === 'warn' ? 1 - s.left / R.WARN : 0; // 0: looking away; 1: facing the room
      g.lineWidth = Math.max(2, u * 0.07);
      g.strokeStyle = INK;
      g.fillStyle = WOOD;
      g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.fill();
      if (turn > 0) {
        const fx = hx + 2 * hr * (1 - turn); // the middle of the face
        g.save();
        g.clip();
        g.fillStyle = CREAM;
        g.beginPath(); g.arc(fx, hy, hr, 0, Math.PI * 2); g.fill();
        g.fillStyle = INK;
        for (const side of [-1, 1]) { g.beginPath(); g.arc(fx + side * 0.38 * hr, hy - 0.12 * hr, 0.17 * hr, 0, Math.PI * 2); g.fill(); }
        g.fillRect(fx - 0.3 * hr, hy + 0.42 * hr, 0.6 * hr, 0.1 * hr);
        g.restore();
      } else { g.beginPath(); g.moveTo(hx, hy - hr); g.lineTo(hx, hy - hr * 0.25); g.stroke(); } // the parting of its hair
      g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.stroke();
      if (s.eye === 'watch') { // a frame round the whole floor while it watches
        g.strokeStyle = HOT;
        g.lineWidth = 0.14 * u;
        g.strokeRect(box.x + 0.1 * u, box.y + 0.1 * u, box.w - 0.2 * u, box.h - 0.2 * u);
      }

      P.forEach((p, who) => {
        const q = s.runners[who];
        const sway = q.v > 0 ? Math.sin(s.t * 24 + who) * r * 0.12 : 0; // a runner wobbles; a statue does not
        drawToken(g, p, X(x0 + (who + 0.5) * lane) + sway, Y(START_Y - q.x * (START_Y - HOME_Y)), r, p.away ? 0.5 : 1);
      });
    },
  });

  ctx.onInput((id, msg) => {
    if (s && msg && typeof msg === 'object') R.hold(s, seat(id), msg.h); // noted at any time, as a stick is
  });

  return { sync: run.sync, stop: run.stop };
}
