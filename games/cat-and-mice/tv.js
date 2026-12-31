// Cat and Mice on the TV: the maze, the cheese, the catnip, one cat and the mice. Every round another player is
// the cat. The cat has pointed ears and a red ring; the mice have round ears.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, PRINT, WOOD, VERMILION, SHADOW, FONT } from '../../kit/stage.js';
import * as M from './rules.js';

const TOP = 0.9; // squares of room above the maze, for the cheese left and the time

export default function start(ctx) {
  const P = ctx.players, seat = (id) => P.findIndex((p) => p.id === id);
  const ROUNDS = QUICK ? 1 : Math.min(P.length, 4);
  let s = null, cat = 0; // cat: the player who is the cat this round

  const run = rounds(ctx, {
    label: 'The maze with the cheese, the catnip, the cat and the mice. The line above it says what is happening.',
    rounds: ROUNDS,
    go: 'Go! Mice, eat the cheese. Catnip puts the cat to sleep.',
    out: (id) => !!s && !s.pieces[seat(id)].free,
    view: (id) => { const who = seat(id), p = s?.pieces[who]; return { cat: who === cat, catName: P[cat].name, free: !!p?.free, cheese: p?.cheese ?? 0, asleep: !!s && s.sleep > 0 }; },
    begin(round) {
      cat = (round - 1) % P.length;
      s = M.newRound(P.length, cat, QUICK);
      queueMicrotask(() => { run.say.textContent = `${ROUNDS > 1 ? `Round ${round} of ${ROUNDS}. ` : ''}${P[cat].name} is the cat. Get ready.`; }); // after rounds() has put its own line there
    },
    step() {
      P.forEach((p, who) => { if (p.away) M.turn(s, who, -1); }); // a phone that dropped out: its piece stands still
      const e = M.step(s, STEP);
      if (e.ate.length) { ctx.sound.play('pickup'); e.ate.forEach((who) => run.tell(P[who].id, { buzz: 40 })); }
      if (e.nip >= 0) { run.say.textContent = `${P[e.nip].name} ate the catnip. The cat sleeps.`; ctx.sound.play('burst'); run.tell(P[cat].id, { buzz: 200 }); }
      if (e.woke) { run.say.textContent = 'The cat is awake.'; ctx.sound.play('tick'); run.tell(P[cat].id); }
      if (e.caught.length) {
        run.say.textContent = `${namesText(e.caught.map((who) => P[who].name))} ${e.caught.length > 1 ? 'are' : 'is'} caught.`;
        ctx.sound.play('out');
        e.caught.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      return e.done ? M.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, M.COLS / (M.ROWS + TOP)), u = box.w / M.COLS, x0 = box.x, y0 = box.y + TOP * u;
      const X = (x) => x0 + (x + 0.5) * u, Y = (y) => y0 + (y + 0.5) * u; // the middle of a square
      const disc = (x, y, r) => { g.beginPath(); g.arc(x, y, r * u, 0, Math.PI * 2); };
      g.lineJoin = 'round'; g.lineCap = 'round'; g.textBaseline = 'middle';
      g.fillStyle = CREAM; g.font = `${u * 0.5}px ${FONT}`; // above the maze: the cheese still to eat, and the seconds left
      g.textAlign = 'left'; g.fillText(`Cheese left: ${M.cheeseLeft(s)}`, x0, box.y + TOP * u * 0.45);
      if (phase === 'play') { g.textAlign = 'right'; g.fillText(`${Math.ceil(s.limit - s.t)} s`, x0 + box.w, box.y + TOP * u * 0.45); }
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.08, y0 + u * 0.1, box.w, M.ROWS * u);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, M.ROWS * u);
      g.fillStyle = PRINT; // a faint mark in the middle of every square
      for (let y = 0; y < M.ROWS; y++) for (let x = 0; x < M.COLS; x++) { disc(X(x), Y(y), 0.04); g.fill(); }
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.1); // the walls, between the squares
      g.beginPath();
      for (let y = 0; y < M.ROWS; y++) for (let x = 0; x < M.COLS; x++) {
        if (x < M.COLS - 1 && s.maze.right[y][x]) { g.moveTo(x0 + (x + 1) * u, y0 + y * u); g.lineTo(x0 + (x + 1) * u, y0 + (y + 1) * u); }
        if (y < M.ROWS - 1 && s.maze.down[y][x]) { g.moveTo(x0 + x * u, y0 + (y + 1) * u); g.lineTo(x0 + (x + 1) * u, y0 + (y + 1) * u); }
      }
      g.stroke();
      g.strokeRect(x0, y0, box.w, M.ROWS * u);
      g.lineWidth = Math.max(1.5, u * 0.04);
      for (const [x, y] of s.nips) { // catnip: a pale disc with a sprig of three ink leaves
        g.fillStyle = PRINT; disc(X(x), Y(y), 0.3); g.fill(); g.stroke();
        g.fillStyle = INK;
        for (const a of [-0.7, 0, 0.7]) { g.beginPath(); g.ellipse(X(x) + Math.sin(a) * u * 0.11, Y(y) + u * 0.04 - Math.cos(a) * u * 0.07, u * 0.06, u * 0.16, a, 0, Math.PI * 2); g.fill(); }
      }
      for (const [x, y] of s.cheese) { // cheese: a wooden-yellow wedge with two holes
        g.fillStyle = WOOD;
        g.beginPath(); g.moveTo(X(x) - u * 0.3, Y(y) + u * 0.22); g.lineTo(X(x) + u * 0.3, Y(y) + u * 0.22); g.lineTo(X(x) + u * 0.3, Y(y) - u * 0.24); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = INK;
        disc(X(x) + u * 0.05, Y(y) + u * 0.11, 0.05); g.fill(); disc(X(x) + u * 0.19, Y(y) - u * 0.02, 0.04); g.fill();
      }
      s.pieces.forEach((p, who) => { // the mice: round ears behind the piece
        if (who === cat || !p.free) return;
        const x = X(p.px), y = Y(p.py), alpha = P[who].away ? 0.5 : 1;
        g.globalAlpha = alpha; g.fillStyle = INK;
        for (const side of [-1, 1]) { disc(x + side * u * 0.25, y - u * 0.26, 0.15); g.fill(); }
        g.globalAlpha = 1;
        drawToken(g, P[who], x, y, M.MOUSE * u, alpha);
      });
      const c = s.pieces[cat], x = X(c.px), y = Y(c.py), r = M.CAT * u, asleep = s.sleep > 0; // the cat: pointed ears, and a red ring while it is awake
      g.globalAlpha = asleep ? 0.5 : 1; g.fillStyle = INK;
      for (const side of [-1, 1]) { g.beginPath(); g.moveTo(x + side * r * 0.95, y - r * 0.3); g.lineTo(x + side * r * 0.85, y - r * 1.45); g.lineTo(x + side * r * 0.1, y - r * 0.9); g.closePath(); g.fill(); }
      g.globalAlpha = 1;
      if (!asleep) { g.strokeStyle = VERMILION; g.lineWidth = Math.max(2, u * 0.08); disc(x, y, M.CAT * 1.16); g.stroke(); }
      drawToken(g, P[cat], x, y, r, asleep ? 0.5 : 1);
      if (asleep) { // asleep: it fades, and two Zs rise from it
        g.fillStyle = INK; g.textAlign = 'center';
        g.font = `${u * 0.34}px ${FONT}`; g.fillText('Z', x + r * 1.2, y - r * 0.9);
        g.font = `${u * 0.24}px ${FONT}`; g.fillText('Z', x + r * 1.75, y - r * 1.5);
      }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if ('d' in msg) M.turn(s, who, msg.d); // the way to go is noted during the count too
  });

  return { sync: run.sync, stop: run.stop };
}
