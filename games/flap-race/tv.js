// Flap Race on the TV: everyone flies the same course of wooden towers. Tap to flap; touch a tower or the
// ground and you are out. The last flyer in the air takes the round.
import { QUICK } from '../../kit/pieces.js';
import { rounds, drawToken, STEP, CREAM, INK, WOOD, SHADOW } from '../../kit/stage.js';
import { BODY, TOWER, FLAP, newCourse, advance, fall, hits } from './rules.js';

const GRACE = 0.6; // seconds of hovering at the start of a round
const LIMIT = 90;

export default function start(ctx) {
  const flyers = ctx.players.map((p) => ({ p, id: p.id, x: 0.22, y: 0.5, vy: 0, alive: true, fall: 0 }));
  const byId = new Map(flyers.map((f) => [f.id, f]));
  let course = newCourse(2), deaths = [], wide = 1.78;

  const run = rounds(ctx, {
    label: 'The course of towers. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Flap! Stay in the air and fly through the gaps.',
    out: (id) => !byId.get(id).alive,
    view: (id) => ({ alive: byId.get(id).alive }),
    begin(round) {
      // The flyers stand in a row so they can be told apart; the row turns by one each round, so nobody is always in front.
      flyers.forEach((f, i) => Object.assign(f, { x: 0.22 + ((i + round) % flyers.length) * 0.045, y: 0.5, vy: 0, alive: true, fall: 0 }));
      course = newCourse(wide + 0.3);
      deaths = [];
    },
    step(t) {
      const speed = advance(course, t, STEP);
      const fell = [];
      for (const f of flyers) {
        if (!f.alive) { f.fall += STEP; fall(f, STEP); f.x -= speed * STEP; continue; }
        if (t > GRACE && !f.p.away) fall(f, STEP); // a phone that dropped out hovers until it is back
        if (!hits(course, f)) continue;
        f.alive = false;
        f.vy = -0.3;
        fell.push(f.id);
        run.say.textContent = `${f.p.name} is out.`;
        ctx.sound.play('out');
        run.tell(f.id, { buzz: 200 });
      }
      if (fell.length) { deaths.push(fell); run.paintHud(); }
      const up = flyers.filter((f) => f.alive).map((f) => f.id);
      if (up.length > 1 && t < LIMIT) return null;
      return [...(up.length ? [up] : []), ...[...deaths].reverse()]; // the last in the air, then the others, last out first
    },
    draw(g, w, hgt) {
      wide = w / hgt;
      const u = hgt, ground = u * 0.02;
      g.fillStyle = 'rgba(246, 239, 221, .12)'; // far chalk hills, drifting slowly
      for (let k = -1; k < 6; k++) { const hx = ((k * 0.6 - (course.dist * 0.2) % 0.6) * u); g.beginPath(); g.ellipse(hx + u * 0.3, u, u * 0.42, u * (0.16 + (k & 1) * 0.07), 0, Math.PI, 0); g.fill(); }
      for (const tower of course.towers) {
        const x = tower.x * u, tw = TOWER * u, top = (tower.gap.y - tower.gap.h / 2) * u, bottom = (tower.gap.y + tower.gap.h / 2) * u;
        for (const [y, hh] of [[0, top], [bottom, u - bottom]]) {
          g.fillStyle = SHADOW; g.fillRect(x + tw * 0.08, y, tw, hh);
          g.fillStyle = WOOD; g.fillRect(x, y, tw, hh);
          g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.004); g.strokeRect(x, y, tw, hh);
          g.strokeStyle = 'rgba(28, 26, 22, .35)'; g.lineWidth = Math.max(1, u * 0.002);
          const block = tw * 0.8; // the towers are stacks of wooden blocks
          for (let by = y === 0 ? top - block : bottom + block; y === 0 ? by > 0 : by < u; by += y === 0 ? -block : block) { g.beginPath(); g.moveTo(x, by); g.lineTo(x + tw, by); g.stroke(); }
        }
        g.fillStyle = CREAM; // the lips of the gap, so its edges read from the sofa
        g.fillRect(x - tw * 0.06, top - u * 0.012, tw * 1.12, u * 0.012);
        g.fillRect(x - tw * 0.06, bottom, tw * 1.12, u * 0.012);
      }
      g.fillStyle = CREAM; g.fillRect(0, u - ground, w, ground);
      for (const f of flyers) {
        if (!f.alive && f.fall > 1.2) continue;
        drawToken(g, f.p, f.x * u, Math.min(f.y, 1.2) * u, BODY * u, f.alive ? (f.p.away ? 0.5 : 1) : Math.max(0, 1 - f.fall / 1.2));
      }
    },
  });

  ctx.onInput((id, msg) => {
    const f = byId.get(id);
    if (f && msg && typeof msg === 'object' && msg.flap && run.phase === 'play' && f.alive) f.vy = -FLAP;
  });

  return { sync: run.sync, stop: run.stop };
}
