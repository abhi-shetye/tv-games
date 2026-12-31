// Mole Patch on the TV: a patch of nine holes. A mole comes out of one, and the first phone to tap that hole
// scores. One pop in five is a hedgehog: tap it and you lose 2 points. The points rank the game.
import { h, token, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { loop, fit, inside, drawToken, CREAM, INK, VERMILION, PRINT, WOOD, SHADOW, FONT } from '../../kit/stage.js';
import * as M from './rules.js';

const UMBER = '#8b6b52'; // the mole's coat: the umber of the players' pieces
const RISE_MS = 80; // a pop stands in its hole at once; it only grows its last third in this time
const MARK_MS = 700; // how long the piece of the player who took it stays on the hole
const END_MS = QUICK ? 1200 : 2000; // the table reads the points before the ranking comes up

export default function start(ctx) {
  const P = ctx.players, byId = new Map(P.map((p) => [p.id, p]));
  const s = M.newGame(P.map((p) => p.id), performance.now(), Math.random, QUICK ? M.QUICK_TUNE : M.TUNE);
  const last = new Map(); // player id -> [a count, what their last tap was], so a phone buzzes once for each
  let endTimer = 0;
  const moles = new Map(), hogs = new Map(); // player id -> moles hit, hedgehogs hit

  const hud = h('ul', { class: 'arena-hud', 'aria-label': 'Points so far' });
  const say = h('p', { class: 'arena-say status', role: 'status', text: 'Get ready. Tap the hole where the mole comes out. Do not tap the hedgehog.' });
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The patch of nine holes. The line above it says what is happening.' });
  ctx.root.append(h('div', { class: 'arena' }, hud, say, canvas));
  const g = canvas.getContext('2d');

  const tell = (id) => ctx.send(id, { pts: s.pts.get(id), lock: Math.max(0, Math.round(s.lock.get(id) - performance.now())), last: last.get(id) ?? null, over: s.over });
  const paintHud = () => hud.replaceChildren(...P.map((p) => h('li', { class: p.away ? 'out' : null },
    token(p.token, p.name), h('span', { class: 'name', text: p.name }), h('span', { class: 'wins', text: `${s.pts.get(p.id)} ${s.pts.get(p.id) === 1 ? 'pt' : 'pts'}` }))));

  // The last pop is down: tell every phone, leave the points up for a moment, then rank.
  function finish() {
    say.textContent += ' That was the last one.';
    P.forEach((p) => tell(p.id));
    const stats = () => statsFor(P, (p) => ({ Points: s.pts.get(p.id), 'Moles hit': moles.get(p.id) ?? 0, Hedgehogs: hogs.get(p.id) ?? 0 }));
    endTimer = setTimeout(() => ctx.end(rankBy(s.pts), stats()), END_MS);
  }

  // What the clock did: a pop came out, or went down by itself.
  function news(what) {
    if (!what) return;
    if (what === 'pop') {
      const hog = M.current(s).hog;
      say.textContent = `${hog ? 'A hedgehog! Do not tap it.' : 'A mole!'} Pop ${s.n} of ${s.pops.length}.`;
      ctx.sound.play(hog ? 'bump' : 'tick'); // two sounds, so the ear can tell them apart too
    } else {
      say.textContent = s.gone.hog ? 'The hedgehog went back down.' : 'The mole got away.';
    }
    if (s.over) finish();
  }

  // ---------- drawing ----------

  // A body that stands in a hole: round on top, and its foot is the near edge of the hole.
  function body(x, y, r, top) {
    g.beginPath();
    g.moveTo(x - r, y);
    g.lineTo(x - r, top + r);
    g.arc(x, top + r, r, Math.PI, 0);
    g.lineTo(x + r, y);
    g.ellipse(x, y, r, r * 0.34, 0, 0, Math.PI);
    g.fill();
  }
  const blob = (x, y, rx, ry, colour) => { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };

  function mole(x, y, r, top) {
    g.fillStyle = UMBER;
    body(x, y, r, top);
    blob(x - r * 1.02, y, r * 0.26, r * 0.15, WOOD); // two paws on the rim of the hole
    blob(x + r * 1.02, y, r * 0.26, r * 0.15, WOOD);
    blob(x, top + r * 1.28, r * 0.52, r * 0.4, WOOD);
    blob(x, top + r * 1.04, r * 0.21, r * 0.15, INK);
    blob(x - r * 0.42, top + r * 0.7, r * 0.1, r * 0.1, INK);
    blob(x + r * 0.42, top + r * 0.7, r * 0.1, r * 0.1, INK);
  }

  function hedgehog(x, y, r, top) {
    const cy = top + r;
    g.fillStyle = INK;
    g.beginPath();
    for (let k = 0; k <= 8; k++) { // spikes over the top, from one side to the other
      const a = Math.PI + k * Math.PI / 8;
      g.moveTo(x + Math.cos(a - 0.17) * r, cy + Math.sin(a - 0.17) * r);
      g.lineTo(x + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r * 1.4);
      g.lineTo(x + Math.cos(a + 0.17) * r, cy + Math.sin(a + 0.17) * r);
    }
    for (const side of [-1, 1]) { // and one more low on each side
      const sy = cy + (y - cy) * 0.45;
      g.moveTo(x + side * r, sy - r * 0.17);
      g.lineTo(x + side * r * 1.4, sy);
      g.lineTo(x + side * r, sy + r * 0.17);
    }
    g.fill();
    body(x, y, r, top);
    blob(x, top + r * 1.22, r * 0.6, r * 0.48, WOOD);
    blob(x - r * 0.27, top + r * 1.08, r * 0.09, r * 0.09, INK);
    blob(x + r * 0.27, top + r * 1.08, r * 0.09, r * 0.09, INK);
    blob(x, top + r * 1.36, r * 0.15, r * 0.15, VERMILION);
  }

  function draw() {
    const [w, hgt] = fit(canvas), now = performance.now();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, hgt);
    const box = inside(w * 0.97, hgt * 0.96, 1.3), u = box.h / 3, cw = box.w / 3; // the sheet: three rows of height u
    const x0 = (w - box.w) / 2, y0 = (hgt - box.h) / 2 - u * 0.02;
    g.fillStyle = SHADOW;
    g.fillRect(x0 + u * 0.05, y0 + u * 0.07, box.w, box.h);
    g.fillStyle = CREAM;
    g.fillRect(x0, y0, box.w, box.h);
    g.strokeStyle = PRINT; // a printed frame, as on a game board
    g.lineWidth = Math.max(2, u * 0.02);
    g.strokeRect(x0 + u * 0.05, y0 + u * 0.05, box.w - u * 0.1, box.h - u * 0.1);

    const pop = M.current(s), took = s.gone && s.gone.by != null && now - s.gone.at < MARK_MS ? s.gone : null;
    for (let i = 0; i < 9; i++) {
      const x = x0 + (i % 3 + 0.5) * cw, y = y0 + (Math.floor(i / 3) + 0.76) * u;
      blob(x, y, u * 0.4, u * 0.13, INK);
      if (pop && pop.hole === i) {
        const grown = 0.68 + 0.32 * Math.min(1, (now - s.upAt) / RISE_MS), r = u * 0.25, top = y - u * 0.56 * grown;
        if (pop.hog) {
          g.strokeStyle = VERMILION; // the one danger on the sheet: a ring round its hole
          g.lineWidth = u * 0.035;
          g.beginPath();
          g.ellipse(x, y, u * 0.46, u * 0.17, 0, 0, Math.PI * 2);
          g.stroke();
          hedgehog(x, y, r, top);
        } else mole(x, y, r, top);
      } else if (took && took.hole === i) { // who took it, and what it was worth
        drawToken(g, byId.get(took.by), x, y - u * 0.26, u * 0.2);
        g.fillStyle = took.hog ? VERMILION : INK;
        g.font = `${u * 0.2}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(took.hog ? '\u22122' : '+1', x, y - u * 0.56);
      }
    }
  }

  // The clock is read at every step, and the picture is drawn in the same frame: a pop is on screen at once.
  const stop = loop(() => news(M.tick(s, performance.now())), draw);

  // ---------- input from the phones (untrusted: the rules check everything) ----------

  ctx.onInput((id, msg) => {
    if (!msg || typeof msg !== 'object' || s.over) return;
    const now = performance.now();
    news(M.tick(s, now)); // the clock first, then the tap
    const what = M.tap(s, id, msg.h, now);
    if (!what) return;
    last.set(id, [(last.get(id)?.[0] ?? 0) + 1, what]);
    if (what === 'hit' || what === 'hog') {
      const hits = what === 'hit' ? moles : hogs;
      hits.set(id, (hits.get(id) ?? 0) + 1);
      say.textContent = what === 'hit' ? `${byId.get(id).name} got the mole.` : `${byId.get(id).name} tapped the hedgehog: 2 points gone.`;
      ctx.sound.play(what === 'hit' ? 'pickup' : 'out');
    }
    if (what !== 'late') paintHud();
    if (s.over) finish();
    else tell(id);
  });

  paintHud();
  return {
    sync(id) { if (s.pts.has(id)) tell(id); },
    stop() { stop(); clearTimeout(endTimer); },
  };
}
