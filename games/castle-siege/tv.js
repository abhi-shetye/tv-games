// Castle Siege on the TV: two castles from the side. A wall of bricks with a flag behind it at each end, and a
// catapult for every player. A catapult's arm shows its angle; it turns cream when it is loaded and fills with
// the accent as the shot is charged. Break the wall and hit the flag.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, PRINT, WOOD, HOT, FONT } from '../../kit/stage.js';
import { SHORT, matesOf } from '../../kit/teams.js';
import * as T from './rules.js';

const LIMIT = QUICK ? 8 : 90; // seconds: then the wall with more bricks takes the round
const GROUND = 0.7; // height of the strip of ground at the bottom of the field, in the field's units
const ARM = 0.9; // length of a catapult's arm on the screen, units

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, who) => who % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const aims = P.map(() => 0.5); // where each phone's slider stands: it stays there from round to round
  const size = [0, 1].map((side) => Math.min(0.36, 2.06 / sides.filter((x) => x === side).length)); // a piece's radius, units: smaller when a team's catapults stand close
  let s = null, won = null; // won: the side that took the round, -1 when shared

  const run = rounds(ctx, {
    label: 'Two castles from the side: a wall of bricks and a flag at each end, the catapults between them and the stones in the air. The line above says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Break the wall and hit the flag behind it.',
    view: (id) => ({ side: sides[seat(id)], mates: matesOf(P, sides, seat(id)), bricks: [T.bricks(s, 0), T.bricks(s, 1)], won }),
    begin() { s = T.newRound(sides); aims.forEach((y, who) => T.aim(s, who, y)); won = null; },
    step() {
      P.forEach((p, who) => { if (p.away) T.rest(s, who); }); // a phone that dropped out does not fire
      const e = T.step(s, STEP);
      if (e.thud) ctx.sound.play('tick');
      for (const { side, by } of e.knock) {
        const left = T.bricks(s, side);
        run.say.textContent = `${P[by].name} knocks a brick out of the ${SHORT[side]} wall. ${left} ${left === 1 ? 'brick' : 'bricks'} left.`;
        ctx.sound.play('burst');
      }
      if (e.knock.length) P.forEach((p, who) => run.tell(p.id, e.knock.some((k) => k.side === sides[who]) ? { buzz: 60 } : undefined)); // every phone counts the bricks
      const order = T.order(s, LIMIT);
      if (!order) return null;
      won = order.length > 1 ? sides[order[0][0]] : -1;
      const why = e.flag.length ? `${P[e.flag[0].by].name} hits the ${SHORT[e.flag[0].side]} flag.` : `Time is up. Bricks left: Cream ${T.bricks(s, 0)}, Red ${T.bricks(s, 1)}.`;
      queueMicrotask(() => { run.say.textContent = `${why} ${run.say.textContent}`; }); // in front of the line of rounds(), which names the team
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, T.W / T.H), u = box.w / T.W, thin = Math.max(2, u * 0.05);
      const X = (x) => box.x + x * u, Y = (y) => box.y + box.h - (GROUND + y) * u; // y is the height above the ground
      g.lineJoin = 'round'; g.lineCap = 'butt'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeStyle = INK; g.lineWidth = thin;
      g.fillStyle = WOOD; // the ground: a plank along the bottom
      g.fillRect(box.x, Y(0), box.w, GROUND * u);
      g.strokeRect(box.x, Y(0), box.w, GROUND * u);
      for (const side of [0, 1]) {
        const at = (d) => X(side ? T.W - d : d), top = s.down[side] ? 0.7 : T.FLAG_TOP; // a flag that was hit hangs low
        g.lineWidth = u * 0.1; // the flag: a pole and a pennant; Red's has a broken edge
        g.beginPath(); g.moveTo(at(T.POLE), Y(0)); g.lineTo(at(T.POLE), Y(T.FLAG_TOP)); g.stroke();
        g.lineWidth = thin;
        g.fillStyle = side ? HOT : CREAM;
        if (side) g.setLineDash([u * 0.16, u * 0.1]);
        g.beginPath(); g.moveTo(at(T.POLE), Y(top)); g.lineTo(at(T.POLE + 0.55), Y(top - 0.3)); g.lineTo(at(T.POLE), Y(top - 0.6)); g.closePath(); g.fill(); g.stroke();
        g.setLineDash([]);
        g.fillStyle = PRINT; // the wall: the bricks that still stand
        s.walls[side].forEach((n, col) => {
          const x = Math.min(at(T.BACK + col * T.BRICK), at(T.BACK + (col + 1) * T.BRICK));
          for (let row = 0; row < n; row++) { g.fillRect(x, Y((row + 1) * T.BRICK), T.BRICK * u, T.BRICK * u); g.strokeRect(x, Y((row + 1) * T.BRICK), T.BRICK * u, T.BRICK * u); }
        });
        g.fillStyle = CREAM; g.font = `${u * 0.5}px ${FONT}`; // how many are left, above it
        g.fillText(String(T.bricks(s, side)), at(T.BACK + (T.COLS * T.BRICK) / 2), Y(T.ROWS * T.BRICK + 0.55));
      }
      if (phase === 'play' && LIMIT - s.t < 10) { g.font = `${u * 0.7}px ${FONT}`; g.fillText(String(Math.ceil(LIMIT - s.t)), X(T.W / 2), box.y + u * 0.7); } // the last seconds, counted down
      s.cats.forEach((c, who) => {
        const x = X(c.x), y = Y(T.RIDE), r = u * size[c.side], alpha = P[who].away ? 0.5 : 1, power = T.chargeOf(s, who);
        const ax = Math.cos(c.angle) * (c.side ? -1 : 1), ay = -Math.sin(c.angle), from = r * 1.7;
        const arm = (len, wide, colour) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); g.moveTo(x + ax * from, y + ay * from); g.lineTo(x + ax * (from + len), y + ay * (from + len)); g.stroke(); };
        g.globalAlpha = alpha;
        g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = thin; // the cart
        g.fillRect(x - r, Y(0.18), r * 2, u * 0.18); g.strokeRect(x - r, Y(0.18), r * 2, u * 0.18);
        g.lineCap = 'round';
        arm(ARM * u, u * 0.2, INK); // the arm points where the stone will go: ink while it loads, cream when it is ready
        if (c.wait <= 0) arm(ARM * u, u * 0.1, CREAM);
        if (power !== null) arm(ARM * u * power, u * 0.1, HOT); // the charge runs up the arm and down again
        g.lineCap = 'butt';
        g.globalAlpha = 1;
        drawBand(g, c.side, x, y, r, alpha);
        drawToken(g, P[who], x, y, r, alpha);
      });
      g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = thin; // the stones
      for (const stone of s.stones) { g.beginPath(); g.arc(X(stone.x), Y(stone.y), T.STONE * u, 0, Math.PI * 2); g.fill(); g.stroke(); }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (msg.p !== undefined && T.aim(s, who, msg.p)) aims[who] = msg.p;
    // A button held through the count starts to charge at "Go"; nothing fires before or after the round.
    if ((msg.h === 0 || msg.h === 1) && (run.phase === 'play' || run.phase === 'count') && T.hold(s, who, msg.h === 1) === 'fire') ctx.sound.play('bump');
  });

  return { sync: run.sync, stop: run.stop };
}
