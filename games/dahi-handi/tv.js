// Dahi Handi on the TV, seen from the side: two human pyramids, the Cream team's on the left and the Red team's on
// the right, each under its own pot. Every player is one person in a pyramid and holds them upright with the
// slider on the phone. A pyramid stands on a wooden block that rises toward the pot while everyone on it is nearly
// upright; a person who leans right over drops it a third of the way.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, WOOD, PRINT, HOT, FONT } from '../../kit/stage.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';
import * as T from './rules.js';

const CHALK = 'rgba(246, 239, 221, .45)';
// Field units; the field is 16 by 9.
const POT = [4, 12]; // where each pot hangs, and the middle of the pyramid under it
const GROUND = 8.45, ROPE = 0.3, TOP = 1.75; // the floor, the rope the pots hang from, and the bottom of a pot
const TILT = 0.6; // radians a person who is right over is drawn at
const tall = (rows) => (rows.length - 1) * 3 + 3.3; // the height of a pyramid, in radii of a piece

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const away = (who) => P[who].away;
  const hands = P.map(() => 0.5); // where each slider is: a phone says so only when it moves, so it is kept from round to round
  let s = null, won = null, shown = [0, 0]; // won: the side that took the round, -1 when shared; shown: the heights as drawn, which glide

  const run = rounds(ctx, {
    label: 'The two human pyramids, each under its pot. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Keep your piece upright.',
    view: (id) => { const who = seat(id), p = s?.people[who]; return { side: sides[who], mates: matesOf(P, sides, who), won, row: p ? p.row + 1 : 1, rows: p ? s.rows[p.side].length : 1 }; },
    begin(n) { s = T.newRound(sides, QUICK, Math.random, n - 1); hands.forEach((p, who) => T.hold(s, who, p)); won = null; shown = [0, 0]; },
    step() {
      const { fell, over } = T.step(s, STEP, away);
      for (const who of fell) {
        run.say.textContent = `${P[who].name} leant right over. The ${TEAMS[sides[who]]} drops a third of the way.`;
        ctx.sound.play('out');
        run.tell(P[who].id, { buzz: 200 });
      }
      shown = shown.map((h, side) => h + (s.high[side] - h) * 0.15);
      if (!over) return null;
      const order = T.order(s);
      won = order.length > 1 ? sides[order[0][0]] : -1;
      if (s.high.some((h) => h >= 1)) ctx.sound.play('burst');
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, px = (x) => box.x + x * u, py = (y) => box.y + y * u;
      const thin = Math.max(1.5, u * 0.05), chalk = Math.max(2, u * 0.04);
      const r = Math.min(0.5, Math.max(0.3, 4.2 / Math.max(...s.rows.map(tall)))); // every piece has the same size; the taller pyramid sets it
      const most = Math.max(...s.rows.map(tall)) * r, gap = GROUND - TOP - most; // the taller pyramid, and the way its top has to go
      g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeStyle = CHALK; g.lineWidth = chalk; // chalk: the floor, and the rope across the top
      g.beginPath(); g.moveTo(px(0.3), py(GROUND)); g.lineTo(px(15.7), py(GROUND)); g.moveTo(px(0.3), py(ROPE)); g.lineTo(px(15.7), py(ROPE)); g.stroke();

      s.rows.forEach((rows, side) => {
        const cx = POT[side], block = most - tall(rows) * r; // the smaller pyramid stands on a block, so that both tops start level
        const base = GROUND - block - shown[side] * gap, wide = rows[0] * 3.1 * r + r;
        g.strokeStyle = CHALK; g.lineWidth = chalk; // a chalk pole beside it, with a mark at every third of the way
        const pole = cx + (side ? 1 : -1) * (wide / 2 + 0.5);
        g.beginPath(); g.moveTo(px(pole), py(GROUND)); g.lineTo(px(pole), py(GROUND - block - gap));
        for (let k = 0; k <= 3; k++) { g.moveTo(px(pole - 0.2), py(GROUND - block - (gap * k) / 3)); g.lineTo(px(pole + 0.2), py(GROUND - block - (gap * k) / 3)); }
        g.stroke();
        if (phase === 'play' && T.climbing(s, side, away)) { // two marks that point up while the pyramid climbs
          g.strokeStyle = CREAM; g.lineWidth = Math.max(2, u * 0.07);
          g.beginPath();
          for (const k of [0, 1]) { g.moveTo(px(pole - 0.2), py(base - 0.3 - k * 0.3)); g.lineTo(px(pole), py(base - 0.5 - k * 0.3)); g.lineTo(px(pole + 0.2), py(base - 0.3 - k * 0.3)); }
          g.stroke();
        }
        if (GROUND - base > 0.02) { // the block the pyramid stands on: it rises as the pyramid climbs
          g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = thin;
          g.fillRect(px(cx - wide / 2), py(base), wide * u, (GROUND - base) * u); g.strokeRect(px(cx - wide / 2), py(base), wide * u, (GROUND - base) * u);
        }

        const team = s.people.map((p, who) => [p, who]).filter(([p]) => p.side === side).sort((a, b) => a[0].row - b[0].row); // from the ground up
        for (const [p, who] of team) {
          const x = cx + (p.slot - (rows[p.row] - 1) / 2) * 3.1 * r, foot = base - p.row * 3 * r, turn = p.lean * TILT, alpha = away(who) ? 0.5 : 1;
          const hx = px(x + Math.sin(turn) * 2.3 * r), hy = py(foot - Math.cos(turn) * 2.3 * r);
          g.globalAlpha = alpha; // the body: pale while they are nearly upright, the accent while they lean too far
          g.strokeStyle = INK; g.lineWidth = r * u; g.beginPath(); g.moveTo(px(x), py(foot - r * 0.5)); g.lineTo(hx, hy); g.stroke();
          g.strokeStyle = Math.abs(p.lean) > T.NEAR ? HOT : PRINT; g.lineWidth = r * 0.72 * u; g.beginPath(); g.moveTo(px(x), py(foot - r * 0.5)); g.lineTo(hx, hy); g.stroke();
          g.globalAlpha = 1;
          g.save();
          g.translate(hx, hy);
          g.rotate(turn);
          drawBand(g, side, 0, 0, r * u, alpha);
          drawToken(g, P[who], 0, 0, r * u, alpha);
          g.restore();
        }

        g.strokeStyle = CHALK; g.lineWidth = chalk; // the pot on its string: whole, or broken by the pyramid that reached it
        g.beginPath(); g.moveTo(px(cx), py(ROPE)); g.lineTo(px(cx), py(0.75)); g.stroke();
        g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = thin;
        if (s.high[side] < 1) {
          g.beginPath(); g.arc(px(cx), py(1.22), 0.5 * u, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillRect(px(cx - 0.3), py(0.62), 0.6 * u, 0.2 * u); g.strokeRect(px(cx - 0.3), py(0.62), 0.6 * u, 0.2 * u);
        } else {
          for (const way of [-1, 1]) { g.beginPath(); g.arc(px(cx + way * 0.3), py(1.3), 0.5 * u, Math.PI * (way < 0 ? 0.5 : 1.5) + way * 0.35, Math.PI * (way < 0 ? 1.5 : 2.5) + way * 0.35); g.closePath(); g.fill(); g.stroke(); }
          g.fillStyle = CREAM; // the curd comes down
          for (const [ax, ay] of [[-0.3, 0], [0.05, 0.25], [0.32, 0.08], [-0.12, 0.6], [0.16, 0.8]]) { g.beginPath(); g.arc(px(cx + ax), py(1.75 + ay), 0.1 * u, 0, Math.PI * 2); g.fill(); }
        }
        g.fillStyle = CREAM; g.font = `${u * 0.36}px ${FONT}`;
        g.fillText(SHORT[side], px(cx), py(GROUND + 0.3));
      });
      if (phase === 'play' && s.limit - s.t < 10) { // the last seconds, counted down between the pots
        g.font = `${u * 0.8}px ${FONT}`; g.lineWidth = Math.max(3, u * 0.08); g.strokeStyle = INK; g.fillStyle = CREAM;
        g.strokeText(String(Math.ceil(s.limit - s.t)), px(8), py(1.2)); g.fillText(String(Math.ceil(s.limit - s.t)), px(8), py(1.2));
      }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !msg || typeof msg !== 'object' || !Number.isFinite(msg.p)) return;
    hands[who] = Math.min(1, Math.max(0, msg.p)); // noted in every phase: the slider is where it is
    if (s) T.hold(s, who, msg.p);
  });

  return { sync: run.sync, stop: run.stop };
}
