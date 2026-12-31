// Carrom on the TV: the board from above, the striker on the base line, and the points.
import { h, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { loop, fit, drawToken, STEP, CREAM, INK, PRINT, WOOD, VERMILION } from '../../kit/stage.js';
import * as C from './rules.js';

const NAME = { b: 'a black coin', w: 'a white coin', q: 'the queen' };
const pts = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;

export default function start(ctx) {
  const P = ctx.players;
  const s = C.newGame(P.length, QUICK ? 1 : undefined);
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The carrom board. The line beside it says what is happening.' });
  const ui = tvTable(ctx, 'cr', canvas, 'Black is 1 point, white 2. The queen is 5, but only if you pocket another coin with it or straight after. Pocket a coin and you shoot again; pocket the striker and you lose a point.');
  const left = h('p', { class: 'fine' });
  ui.side.append(left);
  const g = canvas.getContext('2d');
  let aim = null, line = '', ending = 0, clackAt = 0, t = 0;
  const coins = P.map(() => 0), fouls = P.map(() => 0); // for the results screen; the queen is not counted as a coin

  const cur = () => P[s.turn];
  const viewOf = (i) => ({ turn: s.phase === 'over' ? null : cur().id, name: cur().name, phase: s.phase, pts: s.pts[i], left: s.left[i], blocked: C.blocked(s), line, x: (s.striker.x - C.BASE[0]) / (C.BASE[1] - C.BASE[0]) });

  function update(text) {
    if (text != null) line = text;
    ui.say.textContent = line;
    const on = C.onBoard(s), n = (kind) => on.filter((c) => c.kind === kind).length;
    left.textContent = `On the board: ${n('w')} white, ${n('b')} black${n('q') ? ' and the queen' : ''}.`;
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: i === s.turn && s.phase !== 'over', tag: s.phase === 'over' ? '' : i === s.turn ? 'Turn' : `${s.left[i]} ${s.left[i] === 1 ? 'turn' : 'turns'} left`, pts: s.pts[i] })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function tell(done) {
    const name = P[done.who].name, got = done.got.map((k) => NAME[k]);
    if (done.foul) fouls[done.who]++; else coins[done.who] += done.got.filter((k) => k !== 'q').length;
    let text = done.foul ? `${name} pockets the striker: a foul${done.points ? ', 1 point off' : ''}.${got.length ? ' The coins go back.' : ''}`
      : got.length ? `${name} pockets ${got.join(' and ')}${done.points ? `: ${pts(done.points)}` : ''}.` : `Nothing drops for ${name}.`;
    if (done.queen === 'due') text += ' Now cover the queen: pocket a coin with the next shot.';
    if (done.queen === 'back') text += ' The queen was not covered and goes back to the middle.';
    if (done.over) return finish(`${text} The game is over.`);
    update(`${text} ${done.again ? `${name} shoots again.` : `${cur().name} is next.`}`);
    ctx.sound.play(done.foul ? 'out' : got.length ? 'pickup' : 'tick');
    ctx.send(cur().id, { ...viewOf(s.turn), buzz: 60 });
  }

  function finish(text) {
    update(text);
    ctx.sound.play('win');
    ending = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, s.pts[i]])), statsFor(P, (p, i) => ({ Points: s.pts[i], Coins: coins[i], Fouls: fouls[i] }))), QUICK ? 1200 : 4000);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who !== s.turn || s.phase !== 'aim' || !msg || typeof msg !== 'object') return;
    if ('x' in msg && C.place(s, who, msg.x)) ctx.send(id, viewOf(who));
    const pair = (v) => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]);
    if ('aim' in msg) aim = pair(msg.aim) ? msg.aim : null;
    if (!pair(msg.shoot)) return;
    if (C.shoot(s, who, msg.shoot[0], msg.shoot[1])) { aim = null; ctx.sound.play('bump'); update(`${cur().name} shoots.`); }
    else if (C.blocked(s)) update(`${cur().name}: a coin is in the way. Move the striker along the line.`);
  });

  const stop = loop(() => {
    t += STEP;
    const out = C.step(s, STEP);
    if (out.clack && t - clackAt > 0.06) { clackAt = t; ctx.sound.play('tick'); }
    if (out.dropped.length) ctx.sound.play('pickup');
    if (out.done) tell(out.done);
  }, () => {
    const [w, hgt] = fit(canvas);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, hgt);
    const size = Math.min(w, hgt), frame = size * 0.05, u = size - frame * 2, X = (x) => frame + x * u, Y = (y) => frame + y * u;
    const disc = (x, y, r, fill, stroke, width = 0.006) => { g.beginPath(); g.arc(X(x), Y(y), r * u, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(1.5, width * u); g.stroke(); } };
    g.fillStyle = WOOD; g.fillRect(0, 0, size, size);
    g.fillStyle = PRINT; g.fillRect(frame, frame, u, u);
    g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.006); g.strokeRect(frame, frame, u, u);
    for (const [x, y] of C.POCKETS) disc(x, y, C.POCKET, INK);
    disc(0.5, 0.5, 0.17, null, WOOD, 0.005);
    disc(0.5, 0.5, C.COIN * 1.15, null, WOOD, 0.005);
    g.strokeStyle = WOOD; g.lineWidth = Math.max(1.5, u * 0.005); // the base line: two rails with a ring at each end
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(X(C.BASE[0]), Y(C.BASE_Y + k * C.STRIKER)); g.lineTo(X(C.BASE[1]), Y(C.BASE_Y + k * C.STRIKER)); g.stroke(); }
    for (const x of C.BASE) disc(x, C.BASE_Y, C.STRIKER, null, WOOD, 0.005);
    for (const c of C.onBoard(s)) {
      disc(c.x, c.y, c.r, c.kind === 'w' ? CREAM : c.kind === 'b' ? INK : VERMILION, INK, 0.005);
      disc(c.x, c.y, c.r * 0.55, null, c.kind === 'w' ? INK : CREAM, 0.004); // the ring that says which coin it is, without the colour
      if (c.kind === 'q') disc(c.x, c.y, c.r * 0.2, CREAM);
    }
    if (s.striker.in || s.phase === 'over') return;
    const k = s.striker;
    if (s.phase === 'aim' && aim) { // the way the shot will go; a longer line is a harder shot
      const len = Math.hypot(aim[0], aim[1]) || 1, power = Math.min(1, len), far = 0.1 + power * 0.32, dx = aim[0] / len, dy = aim[1] / len;
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.008); g.setLineDash([u * 0.02, u * 0.014]);
      g.beginPath(); g.moveTo(X(k.x), Y(k.y)); g.lineTo(X(k.x + dx * far), Y(k.y + dy * far)); g.stroke();
      g.setLineDash([]);
      disc(k.x + dx * far, k.y + dy * far, 0.012, INK);
    }
    drawToken(g, cur(), X(k.x), Y(k.y), k.r * u, cur().away ? 0.5 : 1);
  });

  update(`${cur().name} shoots first. Place the striker, pull back and let go.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { const name = cur().name; if (C.pass(s)) { aim = null; if (s.phase === 'over') finish(`${name} was skipped. The game is over.`); else update(`${name} was skipped. ${cur().name} is next.`); } },
    stop() { stop(); clearTimeout(ending); },
  };
}
