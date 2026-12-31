// Tap Sprint on the TV: a running track with a lane for every player. Each phone has two buttons, one for
// each foot; tap them in turn to run. Three sprints; points for each.
import { QUICK } from '../../kit/pieces.js';
import { rounds, groupsBy, drawToken, STEP, CREAM, INK } from '../../kit/stage.js';

// Tuning. The track is 1 long.
const KICK = 0.034; // speed a good stride adds
const DRAG = 1.4; // how fast a runner slows without strides: six strides a second run at about 0.15 a second
const TRIP = 0.5; // the same foot twice: the runner stumbles and keeps this share of the speed
const MIN_GAP_MS = 55; // strides closer together than this are not human; they are dropped
const LATE = 4; // seconds the others get after the first runner is home
const LIMIT = 25; // a sprint never lasts longer than this

export default function start(ctx) {
  const runners = ctx.players.map((p) => ({ p, id: p.id, x: 0, v: 0, foot: -1, at: 0, home: 0, strides: 0 }));
  const byId = new Map(runners.map((r) => [r.id, r]));
  let firstHome = 0;

  const run = rounds(ctx, {
    label: 'The running track. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Left, right, left, right.',
    begin() { for (const r of runners) Object.assign(r, { x: 0, v: 0, foot: -1, home: 0, strides: 0 }); firstHome = 0; },
    view: (id) => ({ home: byId.get(id).home > 0 }),
    step(t) {
      for (const r of runners) {
        r.v -= r.v * DRAG * STEP;
        if (r.home) continue;
        r.x += r.v * STEP;
        if (r.x < 1) continue;
        r.x = 1;
        r.home = t;
        if (!firstHome) { firstHome = t; run.say.textContent = `${r.p.name} is home first!`; }
        run.tell(r.id, { buzz: 120 });
      }
      const over = runners.every((r) => r.home) || (firstHome && t - firstHome > LATE) || t > LIMIT;
      return over ? groupsBy(runners, (r) => (r.home ? r.home : 1000 - r.x)) : null; // home first by time, then the rest by how far they got
    },
    draw(g, w, hgt) {
      const n = runners.length, lane = hgt / n, x0 = w * 0.07, x1 = w * 0.93, r = Math.min(lane * 0.4, w * 0.035);
      g.lineWidth = Math.max(1, hgt * 0.004);
      g.strokeStyle = 'rgba(246, 239, 221, .4)'; // chalk lane lines on the felt
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, Math.min(hgt - 1, Math.max(1, i * lane))); g.lineTo(w, Math.min(hgt - 1, Math.max(1, i * lane))); g.stroke(); }
      g.fillStyle = 'rgba(246, 239, 221, .7)';
      g.fillRect(x0 - r - 4, 0, Math.max(2, w * 0.003), hgt); // the start line
      const sq = Math.max(6, w * 0.008); // the finish: two columns of cream and ink squares
      for (let y = 0, k = 0; y < hgt; y += sq, k++) for (let c = 0; c < 2; c++) { g.fillStyle = (k + c) % 2 ? INK : CREAM; g.fillRect(x1 + r + c * sq, y, sq, sq); }
      runners.forEach((q, i) => {
        const bob = q.home ? 0 : Math.sin(q.strides * Math.PI / 2) * r * 0.12;
        drawToken(g, q.p, x0 + (x1 - x0) * q.x, (i + 0.5) * lane + bob, r, q.p.away ? 0.5 : 1);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const r = byId.get(id);
    if (!r || !msg || typeof msg !== 'object' || (msg.f !== 0 && msg.f !== 1) || run.phase !== 'play' || r.home) return;
    const now = performance.now();
    if (now - r.at < MIN_GAP_MS) { r.foot = msg.f; return; } // dropped, but remembered: two strides that arrive in a bunch must not make the next one a trip
    r.at = now;
    if (msg.f === r.foot) { r.v *= TRIP; return; }
    r.foot = msg.f;
    r.v += KICK;
    r.strides++;
  });

  return { sync: run.sync, stop: run.stop };
}
