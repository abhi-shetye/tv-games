// Crew Ships on the TV: the sea from above, with a ship for each team and a few rocks. The crews stand in a row
// above the sea with their jobs; the jobs go round every round. Sink the other ship, or have more hull at the end.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, PRINT, WOOD, HOT, FONT } from '../../kit/stage.js';
import { SHORT, membersOf, matesOf } from '../../kit/teams.js';
import * as T from './rules.js';

const LIMIT = QUICK ? 8 : 75; // seconds: then the ship with more hull takes the round
const ROSTER = 1.35; // height of the row of crews above the sea, in the sea's units
const WORDS = { solo: 'All', helm: 'Helm', guns: 'Guns', left: 'Left', right: 'Right', bow: 'Bow', carp: 'Mend' }; // a job, under its player's piece
const CHALK = 'rgba(246, 239, 221, .3)'; // waves: cream, thin on the felt
const WAVES = [[1.2, 1.5], [5.4, 0.9], [9.8, 2.2], [13.6, 1.1], [3.1, 4.4], [7.6, 5.2], [12.2, 4.6], [1.9, 7.6], [6.2, 7.9], [10.6, 7.2], [14.5, 7.8]]; // where they are, units

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, who) => who % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const tellCrew = (side, extra) => membersOf(sides, side).forEach((who) => run.tell(P[who].id, extra));
  let s = null, won = null, planks = [], splashes = [], flash = [0, 0]; // won: the side that took the round, -1 when shared; flash: seconds a ship still shows a hit

  const run = rounds(ctx, {
    label: 'The sea with the two ships, the rocks and the cannon balls. The crews and their jobs stand above it. The line above says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Sink the other ship.',
    view: (id) => { const c = s.crew[seat(id)]; return { side: c.side, mates: matesOf(P, sides, seat(id)), job: c.job, hull: s.ships[c.side].hull, planks: Math.floor(c.planks), won }; },
    begin(n) { s = T.newRound(sides, n); won = null; planks = s.crew.map((c) => Math.floor(c.planks)); splashes = []; flash = [0, 0]; },
    step() {
      P.forEach((p, who) => { if (p.away) T.helm(s, who, 0, 0); }); // a helm whose phone dropped out lets go of the wheel
      const e = T.step(s, STEP);
      splashes = splashes.filter((sp) => (sp.age += STEP) < 0.4).concat(e.splash.map(([x, y]) => ({ x, y, age: 0 })));
      flash = flash.map((f) => Math.max(0, f - STEP));
      for (const side of new Set([...e.rock, ...e.hit])) {
        const ball = e.hit.includes(side);
        run.say.textContent = `The ${SHORT[side]} ship ${ball ? 'is hit' : 'ran on a rock'}. Hull ${s.ships[side].hull}.`;
        ctx.sound.play(ball ? 'burst' : 'skid');
        flash[side] = 0.3;
        tellCrew(side, { buzz: 80 });
      }
      s.crew.forEach((c, who) => { // a carpenter's phone counts the planks
        if (Math.floor(c.planks) !== planks[who]) { planks[who] = Math.floor(c.planks); run.tell(P[who].id); }
      });
      const order = T.order(s, LIMIT);
      if (!order) return null;
      won = order.length > 1 ? s.crew[order[0][0]].side : -1;
      const sunk = s.ships.filter((ship) => ship.hull <= 0);
      const why = sunk.length > 1 ? 'Both ships sink.' : sunk.length ? `The ${SHORT[sunk[0].side]} ship sinks.` : 'Time is up.';
      if (sunk.length) ctx.sound.play('out');
      queueMicrotask(() => { run.say.textContent = `${why} ${run.say.textContent}`; }); // in front of the line of rounds(), which names the team
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, T.W / (T.H + ROSTER)), u = box.w / T.W, x0 = box.x, y0 = box.y + ROSTER * u;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${u * 0.3}px ${FONT}`;
      for (const side of [0, 1]) { // the crews: Cream from the left, Red from the right, each piece with its job under it
        const crew = membersOf(sides, side), gap = Math.min(0.95, 7.2 / crew.length);
        crew.forEach((who, k) => {
          const x = x0 + (side ? T.W - 0.6 - k * gap : 0.6 + k * gap) * u, y = box.y + 0.5 * u, alpha = P[who].away ? 0.5 : 1;
          drawBand(g, side, x, y, u * 0.3, alpha);
          drawToken(g, P[who], x, y, u * 0.3, alpha);
          if (gap > 0.85) { g.fillStyle = CREAM; g.fillText(WORDS[s.crew[who].job], x, box.y + 1.13 * u); }
        });
      }
      if (phase === 'play' && LIMIT - s.t < 10) { g.fillStyle = CREAM; g.font = `${u * 0.6}px ${FONT}`; g.fillText(String(Math.ceil(LIMIT - s.t)), x0 + T.W * u / 2, box.y + 0.6 * u); } // the last seconds, counted down
      g.strokeStyle = PRINT; g.lineWidth = Math.max(2, u * 0.04); // the sea is the felt, inside a printed frame
      g.strokeRect(x0, y0, T.W * u, T.H * u);
      g.save();
      g.translate(x0, y0);
      g.scale(u, u); // from here on, in the sea's units
      g.lineJoin = 'round';
      g.strokeStyle = CHALK; g.lineWidth = 0.05;
      g.beginPath();
      for (const [x, y] of WAVES) { g.moveTo(x, y); g.quadraticCurveTo(x + 0.25, y - 0.22, x + 0.5, y); g.quadraticCurveTo(x + 0.75, y + 0.22, x + 1, y); }
      for (const sp of splashes) { g.moveTo(sp.x + 0.1 + sp.age * 0.7, sp.y); g.arc(sp.x, sp.y, 0.1 + sp.age * 0.7, 0, Math.PI * 2); } // a ball fell in the sea
      g.stroke();
      g.strokeStyle = INK;
      g.fillStyle = PRINT;
      for (const rock of s.rocks) { // a rock: a pale stone with corners
        g.beginPath();
        for (let k = 0; k < 7; k++) g.lineTo(rock.x + Math.cos(k * 0.9) * rock.r * (k % 2 ? 1 : 0.86), rock.y + Math.sin(k * 0.9) * rock.r * (k % 2 ? 1 : 0.86));
        g.closePath(); g.fill(); g.stroke();
      }
      for (const ship of s.ships) {
        const guns = T.loaded(s, ship.side), L = T.PART + T.BEAM, B = T.BEAM;
        g.save();
        g.translate(ship.x, ship.y);
        g.rotate(ship.a);
        g.globalAlpha = ship.hull > 0 ? 1 : 0.35; // a sunk ship fades
        g.fillStyle = INK; // the guns stand out of the hull while they are loaded
        for (const k of [-T.PART, 0, T.PART]) for (const way of [0, 1]) { const len = guns[way] ? 0.24 : 0.07; g.fillRect(k - 0.07, way ? B : -B - len, 0.14, len); }
        if (guns[2] !== null) g.fillRect(L, -0.07, guns[2] ? 0.3 : 0.12, 0.14);
        g.beginPath(); // the hull: a pointed bow and a flat stern
        g.moveTo(L + 0.1, 0); g.quadraticCurveTo(L * 0.5, -B * 1.2, -L * 0.75, -B); g.lineTo(-L, -B * 0.55);
        g.lineTo(-L, B * 0.55); g.lineTo(-L * 0.75, B); g.quadraticCurveTo(L * 0.5, B * 1.2, L + 0.1, 0);
        g.closePath();
        g.fillStyle = WOOD; g.fill(); g.stroke();
        g.fillStyle = ship.side ? HOT : CREAM; // Cream has one wide sail; Red has two sails with a broken edge
        if (ship.side) g.setLineDash([0.14, 0.08]);
        for (const k of ship.side ? [-0.42, 0.38] : [0.05]) { const half = B * (ship.side ? 1.05 : 1.3); g.beginPath(); g.roundRect(k - 0.14, -half, 0.28, half * 2, 0.08); g.fill(); g.stroke(); }
        g.restore();
        if (flash[ship.side] > 0) { g.strokeStyle = HOT; g.lineWidth = 0.08; g.beginPath(); g.arc(ship.x, ship.y, L + 0.25, 0, Math.PI * 2); g.stroke(); g.strokeStyle = INK; g.lineWidth = 0.05; } // just hit
      }
      g.fillStyle = HOT; // the cannon balls
      for (const ball of s.balls) { g.beginPath(); g.arc(ball.x, ball.y, T.BALL, 0, Math.PI * 2); g.fill(); g.stroke(); }
      g.restore();
      g.font = `${u * 0.34}px ${FONT}`; g.textAlign = 'left';
      for (const ship of s.ships) { // the hull of each ship: a bar and a number that go with it
        const bx = x0 + (ship.x - 0.95) * u, by = y0 + (ship.y + (ship.y < 1.9 ? 1.2 : -1.45)) * u;
        g.fillStyle = INK; g.fillRect(bx - 0.05 * u, by - 0.05 * u, 1.5 * u, 0.3 * u);
        g.fillStyle = ship.side ? HOT : CREAM; g.fillRect(bx, by, (1.4 * u * ship.hull) / T.HULL, 0.2 * u);
        g.fillStyle = CREAM; g.fillText(String(ship.hull), bx + 1.55 * u, by + 0.12 * u);
      }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) T.helm(s, who, msg.s[0], msg.s[1]);
    const did = msg.a !== undefined && run.phase === 'play' && T.press(s, who, msg.a);
    if (!did) return;
    ctx.sound.play(did.mend ? 'pickup' : 'bump');
    if (did.mend) tellCrew(s.crew[who].side); // the hull changed
    else run.tell(id, { cool: did.wait, key: msg.a }); // that button shows the wait
  });

  return { sync: run.sync, stop: run.stop };
}
