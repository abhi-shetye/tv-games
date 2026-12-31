// Bumper Arena on the TV. Everyone steers a disc on a round island that keeps shrinking.
// Push the others over the edge; the last disc on the island takes the round. First to 3 rounds wins.
// In teams the round goes to the team with the last disc on the island, and every disc counts its team's rounds.
import { h, token, tokenInfo, faceOf } from '../../kit/pieces.js';
import { statsFor } from '../../kit/rules.js';
import { drawBand } from '../../kit/stage.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';

// Tuning. Distances are in island radii: the island starts with radius 1.
const TARGET = 3; // round wins needed
const BODY = 0.085; // disc radius
const PUSH = 2.8, DRAG = 2.6; // steering force and friction; top speed is PUSH / DRAG radii a second, and a disc answers the stick in about 1 / DRAG seconds
const DASH = 1.7, DASH_WAIT = 2.5; // dash kick, and seconds before the next one
const BOUNCE = 1.3; // above 1, a collision adds a little energy: that is the "bumper"
const HOLD = 5, SHRINK = 60; // seconds before the island starts to shrink, then seconds until it is gone
const STEP = 1 / 60;
const CREDIT = 1.5; // seconds: a fall this soon after a bump is the other disc's knock-out
const CREAM = '#f6efdd', INK = '#1c1a16', VERMILION = '#c8391f', PRINT = '#d9cdaa', SHADOW = 'rgba(14, 36, 28, .5)';
const FONT = '"Alfa Slab One", Georgia, serif';

export default function start(ctx) {
  const sides = ctx.sides; // null: everyone for themselves
  const discs = ctx.players.map((p, i) => ({
    p, id: p.id, name: p.name, token: p.token, initial: faceOf(p.token, p.name), ...tokenInfo(p.token), side: sides?.[i],
    x: 0, y: 0, vx: 0, vy: 0, sx: 0, sy: 0, dashAt: -99, alive: true, fall: 0, flash: 0, wins: 0, buzzAt: -99,
    hitBy: null, hitAt: -99, outs: 0, kos: 0,
  }));
  const byId = new Map(discs.map((d) => [d.id, d]));

  const hud = h('ul', { class: 'arena-hud', 'aria-label': 'Rounds won' });
  const say = h('p', { class: 'arena-say status', role: 'status' });
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The arena. The line above it says what is happening.' });
  ctx.root.append(h('div', { class: 'arena' }, hud, say, canvas));
  const g = canvas.getContext('2d');

  let phase = 'count', clock = 0, t = 0, round = 0, radius = 1, winner = null, bumpAt = -99;

  // ---------- what each phone is told ----------

  const took = (d) => !!winner && (sides ? d.side === winner.side : d === winner); // the round went to this disc, or to its team
  const taker = () => (sides ? `The ${TEAMS[winner.side]}` : winner.name);
  const viewOf = (d) => ({
    phase, round, alive: d.alive, wins: d.wins, target: TARGET, winner: winner ? taker() : null, won: took(d),
    ...(sides && { side: d.side, mates: matesOf(ctx.players, sides, discs.indexOf(d)) }),
  });
  const tell = (d, extra) => ctx.send(d.id, { ...viewOf(d), ...extra });
  const tellAll = () => discs.forEach((d) => tell(d));

  function drawHud() {
    hud.replaceChildren(...discs.map((d) => h('li', { class: [!d.alive && 'out', sides && `side${d.side}`].filter(Boolean).join(' ') || null },
      token(d.token, d.name), h('span', { class: 'name', text: d.name }), sides && h('span', { class: 'tag', text: SHORT[d.side] }), h('span', { class: 'wins', text: `${d.wins} of ${TARGET}` }))));
  }

  // ---------- input from the phones (untrusted: check everything) ----------

  ctx.onInput((id, msg) => {
    const d = byId.get(id);
    if (!d || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s) && Number.isFinite(msg.s[0]) && Number.isFinite(msg.s[1])) {
      let [x, y] = msg.s;
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      d.sx = x;
      d.sy = y;
    }
    if (msg.dash && phase === 'play' && d.alive && t - d.dashAt >= DASH_WAIT) {
      let dx = d.sx, dy = d.sy;
      if (Math.hypot(dx, dy) < 0.2) { dx = d.vx; dy = d.vy; } // stick at rest: dash the way the disc is moving
      const len = Math.hypot(dx, dy);
      if (len < 0.05) return;
      d.vx += (dx / len) * DASH;
      d.vy += (dy / len) * DASH;
      d.dashAt = t;
      d.flash = 0.3;
      tell(d, { cool: DASH_WAIT });
    }
  });

  // ---------- the rounds ----------

  function newRound() {
    round++;
    phase = 'count';
    clock = 0;
    radius = 1;
    winner = null;
    const turn = Math.random() * Math.PI * 2;
    discs.forEach((d, i) => {
      const a = turn + (i / discs.length) * Math.PI * 2;
      Object.assign(d, { x: Math.cos(a) * 0.62, y: Math.sin(a) * 0.62, vx: 0, vy: 0, alive: true, fall: 0, flash: 0, dashAt: -99, hitBy: null });
    });
    say.textContent = `Round ${round}. Get ready.`;
    drawHud();
    tellAll();
  }

  function endRound() {
    const alive = discs.filter((d) => d.alive);
    winner = alive[0] || null;
    for (const d of discs) if (took(d)) d.wins++;
    phase = 'pause';
    clock = 0;
    say.textContent = winner ? `${taker()} takes round ${round}.` : `Nobody takes round ${round}.`;
    drawHud();
    tellAll();
  }

  function afterPause() {
    if (!discs.some((d) => d.wins >= TARGET)) return newRound();
    phase = 'over';
    const scores = [...new Set(discs.map((d) => d.wins))].sort((a, b) => b - a);
    ctx.end(scores.map((w) => discs.filter((d) => d.wins === w).map((d) => d.id)),
      statsFor(discs, (d) => ({ 'Rounds won': d.wins, 'Knock-outs': d.kos, 'Times out': d.outs })));
  }

  // ---------- the simulation: one fixed step ----------

  function step() {
    t += STEP;
    clock += STEP;
    if (phase === 'count') {
      if (clock >= 3) { phase = 'play'; clock = 0; say.textContent = `Round ${round}. Stay on the island.`; ctx.sound.play('start'); tellAll(); }
      return;
    }
    if (phase === 'over') return;
    if (phase === 'play') radius = clock < HOLD ? 1 : Math.max(0, 1 - (clock - HOLD) / SHRINK);

    for (const d of discs) {
      d.flash = Math.max(0, d.flash - STEP);
      if (!d.alive) { d.fall = Math.min(1, d.fall + STEP / 0.4); d.x += d.vx * STEP; d.y += d.vy * STEP; continue; }
      const live = phase === 'play' && !d.p.away; // a phone that dropped out stands still
      d.vx += ((live ? d.sx : 0) * PUSH - d.vx * DRAG) * STEP;
      d.vy += ((live ? d.sy : 0) * PUSH - d.vy * DRAG) * STEP;
      d.x += d.vx * STEP;
      d.y += d.vy * STEP;
    }

    for (let i = 0; i < discs.length; i++) {
      for (let j = i + 1; j < discs.length; j++) {
        const a = discs[i], b = discs[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
        if (dist >= BODY * 2 || dist === 0) continue;
        const nx = dx / dist, ny = dy / dist, overlap = BODY * 2 - dist;
        a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
        b.x += nx * overlap / 2; b.y += ny * overlap / 2;
        const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (closing >= 0) continue;
        const kick = Math.max(0.1, -closing * (1 + BOUNCE) / 2);
        a.vx -= nx * kick; a.vy -= ny * kick;
        b.vx += nx * kick; b.vy += ny * kick;
        a.hitBy = b; b.hitBy = a; a.hitAt = b.hitAt = t;
        if (t - bumpAt > 0.08) { bumpAt = t; ctx.sound.play('bump'); }
        for (const d of [a, b]) if (t - d.buzzAt > 0.25) { d.buzzAt = t; tell(d, { buzz: 30 }); }
      }
    }

    if (phase === 'pause') {
      if (clock >= 2.5) afterPause();
      return;
    }
    for (const d of discs) {
      if (!d.alive || Math.hypot(d.x, d.y) <= radius) continue;
      d.alive = false;
      d.outs++;
      if (d.hitBy && t - d.hitAt <= CREDIT) d.hitBy.kos++;
      say.textContent = `${d.name} is out.`;
      ctx.sound.play('out');
      tell(d, { buzz: 200 });
      drawHud();
    }
    const up = discs.filter((d) => d.alive);
    if (sides ? !up.some((d) => d.side !== up[0].side) : up.length <= 1) endRound(); // in teams: when one team is left
  }

  // ---------- drawing ----------

  function circle(x, y, r) {
    g.beginPath();
    g.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  }

  function draw() {
    const w = canvas.clientWidth, hgt = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5); // capped: a TV chip has few pixels to spare
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(hgt * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(hgt * ratio);
    }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, hgt);
    const cx = w / 2, cy = hgt / 2, unit = Math.min(w, hgt) * 0.46; // pixels in one island radius
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    const r = radius * unit;
    if (r > 1) {
      g.fillStyle = SHADOW; circle(cx, cy + unit * 0.03, r); g.fill();
      g.fillStyle = CREAM; circle(cx, cy, r); g.fill();
      g.strokeStyle = PRINT; g.lineWidth = Math.max(1, unit * 0.006);
      circle(cx, cy, r * 0.66); g.stroke();
      circle(cx, cy, r * 0.33); g.stroke();
      const edge = Math.min(r, Math.max(3, unit * 0.022)); // the vermilion rim is the danger line
      g.strokeStyle = VERMILION; g.lineWidth = edge;
      circle(cx, cy, r - edge / 2); g.stroke();
    }

    if (phase === 'count') {
      g.fillStyle = 'rgba(28, 26, 22, .28)';
      g.font = `${unit * 0.7}px ${FONT}`;
      g.fillText(String(3 - Math.floor(clock)), cx, cy + unit * 0.04);
    }

    for (const d of discs) {
      const size = d.alive ? 1 : 1 - d.fall;
      if (size <= 0) continue;
      const px = cx + d.x * unit, py = cy + d.y * unit, br = BODY * unit * size;
      g.globalAlpha = d.alive && d.p.away ? 0.5 : 1;
      if (sides) drawBand(g, d.side, px, py, br, g.globalAlpha);
      g.fillStyle = SHADOW; circle(px, py + br * 0.2, br); g.fill();
      g.fillStyle = d.hex; circle(px, py, br); g.fill();
      g.strokeStyle = CREAM; g.lineWidth = Math.max(2, br * 0.1); g.stroke();
      g.fillStyle = CREAM;
      if (d.shape === 'disc') { circle(px, py, br * 0.6); g.fill(); }
      else g.fillRect(px - br * 0.52, py - br * 0.52, br * 1.04, br * 1.04);
      g.fillStyle = INK;
      g.font = `${br * 0.8}px ${FONT}`;
      g.fillText(d.initial, px, py + br * 0.05);
      if (d.flash > 0) {
        g.globalAlpha = d.flash / 0.3;
        g.strokeStyle = CREAM; g.lineWidth = Math.max(2, br * 0.12);
        circle(px, py, br * (1.3 + (0.3 - d.flash) * 3)); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---------- the loop ----------

  let raf = 0, last = performance.now(), owed = 0, stopped = false;
  function frame(now) {
    if (stopped) return;
    owed += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (owed >= STEP && !stopped) { step(); owed -= STEP; }
    if (!stopped) { draw(); raf = requestAnimationFrame(frame); }
  }

  newRound();
  raf = requestAnimationFrame(frame);

  return {
    sync(id) { const d = byId.get(id); if (d) tell(d); },
    stop() { stopped = true; cancelAnimationFrame(raf); },
  };
}
