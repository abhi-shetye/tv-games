// Tap Sprint on the TV: a running track with a lane for every player. Each phone has two buttons, one for
// each foot; tap them in turn to run. Three sprints; points for each.
// In teams it is a relay: a lane for each team, and its runners run one leg each, one after another (rules.js).
import { QUICK } from '../../kit/pieces.js';
import { rounds, groupsBy, drawToken, drawBand, STEP, CREAM, INK } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as R from './rules.js';

// Tuning. The track is 1 long.
const KICK = 0.034; // speed a good stride adds
const DRAG = 1.4; // how fast a runner slows without strides: six strides a second run at about 0.15 a second
const TRIP = 0.5; // the same foot twice: the runner stumbles and keeps this share of the speed
const MIN_GAP_MS = 55; // strides closer together than this are not human; they are dropped
const LATE = 4; // seconds the others get after the first runner is home
const LIMIT = 25; // a sprint never lasts longer than this
const LEG = 0.5; // in teams: a leg is this much of the track, or more when there are fewer than two legs
const WALK = 0.05; // in teams: the speed of a runner whose phone is away, so a relay never waits for them

export default function start(ctx) {
  const runners = ctx.players.map((p) => ({ p, id: p.id, x: 0, v: 0, foot: -1, at: 0, home: 0, strides: 0 }));
  const byId = new Map(runners.map((r) => [r.id, r]));
  let firstHome = 0;
  const sides = ctx.sides; // null: everyone for themselves
  const legs = sides ? R.newRelay(sides).legs : 1, len = Math.max(LEG, 1 / legs); // a leg's length, in tracks
  let relay = null;

  // In teams: one runner a team at a time, from a standing start; the others wait for their leg.
  function relayStep(t) {
    for (const r of runners) r.v -= r.v * DRAG * STEP;
    for (const side of [0, 1]) {
      const r = runners[R.runnerOf(relay, side)];
      if (!R.advance(relay, side, ((r.p.away ? WALK : r.v) * STEP) / len)) continue;
      const next = runners[R.runnerOf(relay, side)];
      if (next) { Object.assign(next, { v: 0, foot: -1 }); run.say.textContent = `${next.p.name} runs for the ${TEAMS[side]}.`; }
      runners.forEach((q, who) => { if (sides[who] === side) run.tell(q.id, q === next ? { buzz: 120 } : undefined); });
    }
    if (!R.home(relay) && t < (QUICK ? 8 : LIMIT * legs * len)) return null; // at the limit the team that is further takes it
    return R.order(relay).map((group) => group.map((who) => runners[who].id));
  }

  const run = rounds(ctx, {
    label: 'The running track. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Left, right, left, right.',
    begin() { for (const r of runners) Object.assign(r, { x: 0, v: 0, foot: -1, home: 0, strides: 0 }); firstHome = 0; relay = sides && R.newRelay(sides); },
    view: (id) => {
      const who = runners.indexOf(byId.get(id));
      return { home: runners[who].home > 0, ...(relay && { side: sides[who], mates: matesOf(ctx.players, sides, who), job: R.jobOf(relay, who) }) };
    },
    step(t) {
      if (relay) return relayStep(t);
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
      const n = relay ? 2 : runners.length, lane = hgt / n, x0 = w * 0.07, x1 = w * 0.93, r = Math.min(lane * (relay ? 0.16 : 0.4), w * 0.035);
      g.lineWidth = Math.max(1, hgt * 0.004);
      g.strokeStyle = 'rgba(246, 239, 221, .4)'; // chalk lane lines on the felt
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, Math.min(hgt - 1, Math.max(1, i * lane))); g.lineTo(w, Math.min(hgt - 1, Math.max(1, i * lane))); g.stroke(); }
      g.fillStyle = 'rgba(246, 239, 221, .7)';
      g.fillRect(x0 - r - 4, 0, Math.max(2, w * 0.003), hgt); // the start line
      if (relay) for (let k = 1; k < legs; k++) g.fillRect(x0 + ((x1 - x0) * k) / legs - r - 4, 0, Math.max(1, w * 0.0015), hgt); // a thin line where each next leg starts
      const sq = Math.max(6, w * 0.008); // the finish: two columns of cream and ink squares
      for (let y = 0, k = 0; y < hgt; y += sq, k++) for (let c = 0; c < 2; c++) { g.fillStyle = (k + c) % 2 ? INK : CREAM; g.fillRect(x1 + r + c * sq, y, sq, sq); }
      runners.forEach((q, i) => {
        const bob = q.home ? 0 : Math.sin(q.strides * Math.PI / 2) * r * 0.12;
        if (!relay) return drawToken(g, q.p, x0 + (x1 - x0) * q.x, (i + 0.5) * lane + bob, r, q.p.away ? 0.5 : 1);
        // a team's lane has two rows: its runner below, and above it the others where they wait or where they stopped
        const at = [x0 + (x1 - x0) * R.placeOf(relay, i), (sides[i] + 0.5) * lane + (R.jobOf(relay, i) === 'run' ? r * 1.5 + bob : -r * 1.5), r, q.p.away ? 0.5 : 1];
        drawBand(g, sides[i], ...at);
        drawToken(g, q.p, ...at);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const r = byId.get(id);
    if (!r || !msg || typeof msg !== 'object' || (msg.f !== 0 && msg.f !== 1) || run.phase !== 'play' || r.home) return;
    if (relay && runners[R.runnerOf(relay, sides[runners.indexOf(r)])] !== r) return; // in teams a stride counts on your own leg only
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
