// Tank Battle on the TV: a new maze every round, tanks whose shots bounce once. The last tank takes the round.
import { QUICK, tokenInfo } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, PRINT, VERMILION, SHADOW } from '../../kit/stage.js';
import { matesOf } from '../../kit/teams.js';
import * as T from './rules.js';

const LIMIT = 75; // seconds: after this the tanks still standing share the round

export default function start(ctx) {
  const P = ctx.players, hex = P.map((p) => tokenInfo(p.token).hex);
  const [cols, rows] = P.length > 5 ? [11, 6] : [9, 5];
  const sides = ctx.sides; // null: everyone for themselves
  const friendly = !!ctx.opts?.ff; // the host's switch (games/index.js): off, a shot passes through its own tank and its own side
  let s = null, deaths = [], soundAt = 0;

  const run = rounds(ctx, {
    label: 'The maze with the tanks in it. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: `Go! Shots bounce once. One hit and you are out.${friendly ? ` Friendly fire is on: your own shot can hit you${sides ? ' and your team' : ''}.` : ''}`,
    out: (id) => !!s && !s.tanks[P.findIndex((p) => p.id === id)].alive,
    view: (id) => {
      const who = P.findIndex((p) => p.id === id);
      return { alive: !!s?.tanks[who].alive, left: s?.tanks[who].ammo ?? T.MAG, mag: T.MAG, ff: friendly, ...(sides && { side: sides[who], mates: matesOf(P, sides, who) }) };
    },
    begin() { s = T.newRound(P.length, cols, rows, Math.random, sides, friendly); deaths = []; soundAt = 0; }, // the round clock starts again, so the tick's own clock must too
    step(t) {
      P.forEach((p, who) => { if (p.away) T.drive(s, who, 0, 0); }); // a phone that dropped out stands still
      const { died, bounced, loaded } = T.step(s, STEP);
      if (bounced && t - soundAt > 0.1) { soundAt = t; ctx.sound.play('tick'); }
      loaded.forEach((who) => run.tell(P[who].id)); // the phone shows the gun full again
      if (died.length) {
        deaths.push(died.map((who) => P[who].id));
        run.say.textContent = `${died.map((who) => P[who].name).join(' and ')} ${died.length > 1 ? 'are' : 'is'} out.`;
        ctx.sound.play('out');
        died.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      if (sides) return T.teamRound(s.tanks, sides, t >= LIMIT)?.map((group) => group.map((who) => P[who].id)) ?? null; // one team is left, or the limit: the team with more tanks, and with as many they share
      const up = P.filter((_, who) => s.tanks[who].alive).map((p) => p.id);
      if (up.length > 1 && t < LIMIT) return null;
      return [...(up.length ? [up] : []), ...[...deaths].reverse()];
    },
    draw(g, w, hgt) {
      if (!s) return;
      const pad = Math.min(w, hgt) * 0.02, box = inside(w - pad * 2, hgt - pad * 2, cols / rows), u = box.w / cols, x0 = box.x + pad, y0 = box.y + pad;
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.06, y0 + u * 0.08, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, box.h);
      g.fillStyle = PRINT; // a faint mark in the middle of every square
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.beginPath(); g.arc(x0 + (c + 0.5) * u, y0 + (r + 0.5) * u, u * 0.03, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = INK;
      for (const [ax, ay, bx, by] of s.maze.rects) g.fillRect(x0 + ax * u, y0 + ay * u, (bx - ax) * u, (by - ay) * u);
      s.tanks.forEach((tank, who) => {
        const x = x0 + tank.x * u, y = y0 + tank.y * u, r = T.TANK * u;
        g.save();
        g.translate(x, y);
        g.globalAlpha = tank.alive ? (P[who].away ? 0.5 : 1) : 0.3;
        g.rotate(tank.a);
        g.fillStyle = INK; g.fillRect(-r, -r, r * 2, r * 2); // the tracks
        g.fillStyle = hex[who]; g.fillRect(-r * 0.85, -r * 0.68, r * 1.7, r * 1.36); // the hull
        if (tank.alive) { g.fillStyle = INK; g.fillRect(0, -r * 0.16, r * 1.5, r * 0.32); } // the gun
        g.restore();
        if (sides) drawBand(g, sides[who], x, y, r * 0.62, tank.alive ? (P[who].away ? 0.5 : 1) : 0.3);
        drawToken(g, P[who], x, y, r * 0.62, tank.alive ? (P[who].away ? 0.5 : 1) : 0.3);
      });
      for (const shot of s.shots) {
        g.fillStyle = VERMILION; g.strokeStyle = INK; g.lineWidth = Math.max(1, u * 0.015);
        g.beginPath(); g.arc(x0 + shot.x * u, y0 + shot.y * u, T.SHOT * u * 1.3, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    },
  });

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) T.drive(s, who, msg.s[0], msg.s[1]);
    if (msg.fire && run.phase === 'play' && T.fire(s, who)) { ctx.sound.play('bump'); run.tell(id); }
  });

  return { sync: run.sync, stop: run.stop };
}
