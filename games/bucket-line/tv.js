// Bucket Line on the TV: two lines of players, the Cream team's above and the Red team's below, each from its well
// on the left to its tank on the right. A bucket slides along the rail over each line; each phone has one button,
// Pass, for the moment the bucket is over that player's piece.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, WOOD, HOT, FONT } from '../../kit/stage.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';
import * as T from './rules.js';

const CHALK = 'rgba(246, 239, 221, .45)';
const WELL = 1.1, LAST = 12.9, TANK = 14.7; // field units (the field is 16 by 9): the well, the last player of a line, the middle of the tank
const LANE = [2.7, 7.1]; // the height of each line of players

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const away = (who) => P[who].away;
  let s = null, won = null, soundAt = -1; // won: the side that took the round, -1 when shared

  const level = (side) => `${+s.tanks[side].toFixed(1)} of ${s.tank}`;
  function spilled(who, why) {
    run.say.textContent = `${P[who].name} was too ${why}. That bucket starts again at the well.`;
    if (s.t - soundAt > 0.15) { soundAt = s.t; ctx.sound.play('bump'); }
    run.tell(P[who].id, { buzz: 150 });
  }
  function filled(side) {
    run.say.textContent = `The ${TEAMS[side]} has ${level(side)} in its tank.`;
    ctx.sound.play('pickup');
  }

  const run = rounds(ctx, {
    label: 'The two lines of players, each from its well to its tank, and the buckets on their way. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Tap Pass when the bucket is with you.',
    view: (id) => { const who = seat(id), line = s?.lines[sides[who]] ?? []; return { side: sides[who], mates: matesOf(P, sides, who), won, spot: line.indexOf(who) + 1, line: line.length }; },
    begin() { s = T.newRound(sides, QUICK); won = null; soundAt = -1; },
    step() {
      const { late, fills, over } = T.step(s, STEP, away);
      late.forEach((who) => spilled(who, 'late'));
      fills.forEach(filled);
      if (!over) return null;
      const order = T.order(s);
      won = order.length > 1 ? sides[order[0][0]] : -1;
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, px = (x) => box.x + x * u, py = (y) => box.y + y * u;
      const thin = Math.max(1.5, u * 0.05), xOf = (f) => WELL + (LAST - WELL) * f;
      const r = Math.min(0.5, Math.max(0.3, (LAST - WELL) / Math.max(...s.lines.map((line) => line.length)) / 3.1)); // every piece has the same size; the longer line sets it
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'round';
      s.lines.forEach((line, side) => {
        const m = line.length, cy = LANE[side], zig = (LAST - WELL) / m < r * 3.05 ? r * 0.8 : 0; // a crowded line stands in a zigzag
        const by = cy - zig - r * 1.51 - 0.55; // the height the buckets travel at: clear of the pieces and their bands
        g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.04); // chalk: the rail under the buckets, with a notch over every player
        g.beginPath(); g.moveTo(px(WELL), py(by + 0.4)); g.lineTo(px(TANK - 0.82), py(by + 0.4));
        for (let j = 1; j <= m; j++) { g.moveTo(px(xOf(j / m)), py(by + 0.25)); g.lineTo(px(xOf(j / m)), py(by + 0.55)); }
        g.stroke();

        g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = thin; // the well: a wooden ring round dark water
        g.beginPath(); g.arc(px(WELL), py(cy), 0.6 * u, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = INK; g.beginPath(); g.arc(px(WELL), py(cy), 0.4 * u, 0, Math.PI * 2); g.fill();
        g.strokeStyle = CHALK; g.beginPath(); g.arc(px(WELL), py(cy), 0.22 * u, 0.4, 2.4); g.stroke();

        const tx = TANK - 0.7, ty = cy - 1.5, tw = 1.4, th = 2.3, full = Math.min(1, s.tanks[side] / s.tank); // the tank: the cream water rises in it
        g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = thin;
        g.fillRect(px(tx - 0.12), py(ty - 0.12), (tw + 0.24) * u, (th + 0.24) * u); g.strokeRect(px(tx - 0.12), py(ty - 0.12), (tw + 0.24) * u, (th + 0.24) * u);
        g.fillStyle = INK; g.fillRect(px(tx), py(ty), tw * u, th * u);
        g.fillStyle = CREAM; g.fillRect(px(tx), py(ty + th * (1 - full)), tw * u, th * full * u);
        g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.04); // a mark beside it for every full bucket
        g.beginPath();
        for (let k = 1; k < s.tank; k++) { g.moveTo(px(tx + tw + 0.22), py(ty + (th * k) / s.tank)); g.lineTo(px(tx + tw + 0.42), py(ty + (th * k) / s.tank)); }
        g.stroke();
        g.fillStyle = CREAM; g.font = `${u * 0.4}px ${FONT}`;
        g.fillText(SHORT[side], px(TANK), py(ty - 0.48));
        g.fillText(level(side), px(TANK), py(ty + th + 0.45));

        line.forEach((who, j) => {
          const x = px(xOf((j + 1) / m)), y = py(cy + (j % 2 ? zig : -zig) - (T.withPlayer(s, who) ? r * 0.3 : 0)); // a player reaches up while a bucket is with them
          drawBand(g, side, x, y, r * u, away(who) ? 0.5 : 1);
          drawToken(g, P[who], x, y, r * u, away(who) ? 0.5 : 1);
        });

        for (const b of s.buckets[side]) { // a line with two buckets has smaller ones
          const x = px(xOf(T.whereOf(s, b))), y = py(by), k = (s.buckets[side].length > 1 ? 0.75 : 1) * u;
          g.strokeStyle = INK; g.lineWidth = thin; g.fillStyle = HOT;
          g.beginPath(); g.arc(x, y - 0.3 * k, 0.28 * k, Math.PI, 0); g.stroke(); // the handle
          g.beginPath(); g.moveTo(x - 0.36 * k, y - 0.3 * k); g.lineTo(x + 0.36 * k, y - 0.3 * k); g.lineTo(x + 0.26 * k, y + 0.3 * k); g.lineTo(x - 0.26 * k, y + 0.3 * k); g.closePath(); g.fill(); g.stroke();
        }
        g.fillStyle = CREAM; // a spill: drops fall from where the bucket was
        for (const p of s.splashes) {
          if (p.side !== side) continue;
          const age = (s.t - p.t) / T.SPLASH;
          for (const a of [-1, -0.5, 0, 0.5, 1]) { g.beginPath(); g.arc(px(xOf(p.f) + a * age * 0.7), py(by + 0.2 + age * (1 - Math.abs(a) * 0.5) * 0.9), (0.11 - age * 0.05) * u, 0, Math.PI * 2); g.fill(); }
        }
      });
      if (phase === 'play' && s.limit - s.t < 10) { // the last seconds, counted down between the lines
        g.font = `${u * 0.8}px ${FONT}`; g.lineWidth = Math.max(3, u * 0.08); g.strokeStyle = INK; g.fillStyle = CREAM;
        g.strokeText(String(Math.ceil(s.limit - s.t)), px(8), py(4.7)); g.fillText(String(Math.ceil(s.limit - s.t)), px(8), py(4.7));
      }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (!s || who < 0 || !msg || typeof msg !== 'object' || msg.a !== 1 || run.phase !== 'play') return;
    const did = T.pass(s, who);
    if (did === 'early') spilled(who, 'early');
    else if (did === 'fill') filled(sides[who]);
  });

  return { sync: run.sync, stop: run.stop };
}
