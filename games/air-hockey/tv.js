// Air Hockey on the TV: the table from above. One mallet for every phone; the first side to 7 wins.
import { h, token, namesText, QUICK } from '../../kit/pieces.js';
import { statsFor } from '../../kit/rules.js';
import { loop, fit, inside, drawToken, STEP, CREAM, INK, PRINT, WOOD, VERMILION, SHADOW } from '../../kit/stage.js';
import { matesOf, TEAMS } from '../../kit/teams.js';
import * as A from './rules.js';

const TARGET = QUICK ? 2 : 7;
const SIDES = [`${TEAMS[0]}, left`, `${TEAMS[1]}, right`]; // the lobby's teams, and the goal each one guards

export default function start(ctx) {
  const P = ctx.players;
  const sides = ctx.sides ?? P.map((_, who) => who % 2); // 0: the Cream team, which defends the left goal; 1: the Red team
  const s = A.newGame(sides);
  const team = (side) => P.filter((_, who) => sides[who] === side);
  const names = (side) => namesText(team(side).map((p) => p.name)); // a side may have three
  const score = h('ul', { class: 'arena-hud ah-score', 'aria-label': 'The score' });
  const say = h('p', { class: 'arena-say status', role: 'status' });
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The air hockey table. The line above it says what is happening.' });
  ctx.root.append(h('div', { class: 'arena' }, score, say, canvas));
  const g = canvas.getContext('2d');
  let wait = 2, over = false, flash = 0, soundAt = 0, t = 0; // wait: seconds before the puck is live again

  const viewOf = (who) => ({ side: sides[who], score: s.score, target: TARGET, over, won: over && s.score[sides[who]] >= TARGET, mates: matesOf(P, sides, who) });
  const tellAll = (extra) => P.forEach((p, who) => ctx.send(p.id, { ...viewOf(who), ...extra }));

  function paint() {
    score.replaceChildren(...[0, 1].map((side) => h('li', {},
      h('span', { class: 'side', text: SIDES[side] }),
      h('div', { class: 'who' }, team(side).map((p) => h('span', {}, token(p.token, p.name), p.name))),
      h('span', { class: 'n', text: String(s.score[side]) }))));
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who >= 0 && msg && typeof msg === 'object' && Array.isArray(msg.p)) A.aim(s, who, msg.p[0], msg.p[1]);
  });

  const stop = loop(() => {
    t += STEP;
    flash = Math.max(0, flash - STEP);
    if (over) return;
    if (wait > 0) { // the mallets move, the puck waits
      wait -= STEP;
      const held = { ...s.puck };
      A.step(s, STEP);
      Object.assign(s.puck, held);
      if (wait <= 0) say.textContent = `First to ${TARGET}. ${names(0)} against ${names(1)}.`;
      return;
    }
    const out = A.step(s, STEP);
    if ((out.hit || out.wall) && t - soundAt > 0.08) { soundAt = t; ctx.sound.play(out.hit ? 'bump' : 'tick'); }
    if (out.goal == null) return;
    flash = 0.8;
    wait = 1.6;
    paint();
    if (s.score[out.goal] >= TARGET) {
      over = true;
      say.textContent = `${names(out.goal)} ${team(out.goal).length > 1 ? 'win' : 'wins'} ${s.score[out.goal]} to ${s.score[1 - out.goal]}!`;
      ctx.sound.play('win');
      tellAll({ buzz: 200 });
      const stats = statsFor(P, (p, who) => ({ Goals: s.score[sides[who]], 'Let in': s.score[1 - sides[who]], Side: sides[who] ? 'Right' : 'Left' }));
      setTimeout(() => ctx.end([team(out.goal).map((p) => p.id), team(1 - out.goal).map((p) => p.id)], stats), QUICK ? 1200 : 3500);
      return;
    }
    say.textContent = `Goal for ${names(out.goal)}! ${s.score[0]} to ${s.score[1]}.`;
    ctx.sound.play('pickup');
    tellAll({ buzz: 120 });
  }, () => {
    const [w, hgt] = fit(canvas);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, hgt);
    const rim = Math.min(w, hgt) * 0.035, box = inside(w - rim * 2, hgt - rim * 2, 2), u = box.h, x0 = box.x + rim, y0 = box.y + rim;
    const X = (x) => x0 + x * u, Y = (y) => y0 + y * u;
    g.fillStyle = SHADOW; g.fillRect(x0 - rim + u * 0.02, y0 - rim + u * 0.03, box.w + rim * 2, box.h + rim * 2);
    g.fillStyle = WOOD; g.fillRect(x0 - rim, y0 - rim, box.w + rim * 2, box.h + rim * 2); // the wooden boards
    g.fillStyle = flash > 0 && Math.floor(flash * 8) % 2 ? PRINT : CREAM; g.fillRect(x0, y0, box.w, box.h);
    g.fillStyle = INK; // the goals: dark slots in the end boards
    for (const side of [0, 1]) g.fillRect(side ? X(2) : x0 - rim, Y(A.GOAL[0]), rim, (A.GOAL[1] - A.GOAL[0]) * u);
    g.strokeStyle = PRINT; g.lineWidth = Math.max(2, u * 0.008);
    g.beginPath(); g.moveTo(X(1), y0); g.lineTo(X(1), Y(1)); g.stroke();
    g.beginPath(); g.arc(X(1), Y(0.5), u * 0.16, 0, Math.PI * 2); g.stroke();
    for (const side of [0, 1]) { g.beginPath(); g.arc(X(side * 2), Y(0.5), u * 0.24, side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.006); g.strokeRect(x0, y0, box.w, box.h);
    s.mallets.forEach((m, who) => drawToken(g, P[who], X(m.x), Y(m.y), A.MALLET * u, P[who].away ? 0.5 : 1));
    const p = s.puck;
    g.fillStyle = SHADOW; g.beginPath(); g.arc(X(p.x) + u * 0.006, Y(p.y) + u * 0.01, A.PUCK * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(X(p.x), Y(p.y), A.PUCK * u, 0, Math.PI * 2); g.fill();
    g.strokeStyle = wait > 0 && !over ? VERMILION : CREAM; g.lineWidth = Math.max(2, u * 0.008); // a vermilion ring: the puck is not live yet
    g.beginPath(); g.arc(X(p.x), Y(p.y), A.PUCK * u * 0.6, 0, Math.PI * 2); g.stroke();
  });

  paint();
  say.textContent = 'Get ready. The puck is live when its ring turns pale.';
  tellAll();
  return { sync(id) { const who = P.findIndex((p) => p.id === id); if (who >= 0) ctx.send(id, viewOf(who)); }, stop };
}
