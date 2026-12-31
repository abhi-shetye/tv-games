// Paint the Floor on the TV: a dark floor of small tiles that everyone paints with a roller, and above it a bar
// with everyone's share. A player's mark is the colour of their piece, with an ink dot for a square piece. In a
// team game the Cream team paints cream and the Red team the accent with a dot.
import { QUICK, tokenInfo } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, HOT, VERMILION, SHADOW, FONT } from '../../kit/stage.js';
import { matesOf, SHORT } from '../../kit/teams.js';
import * as F from './rules.js';

const LANDS = { wide: 'A wide roller lands.', fast: 'Speed lands.', bucket: 'A bucket lands.' };
const TAKES = { wide: 'takes the wide roller.', fast: 'takes the speed.', bucket: 'takes the bucket. Splash!' };
const CHALK = 'rgba(246, 239, 221, .16)'; // the faint grid of the bare floor
const RING = 0.4; // seconds a bucket's splash shows as a ring

// What a pickup is, drawn in the accent on its cream disc: a roller, two arrow heads, or a bucket.
function glyph(g, kind, x, y, r) {
  g.fillStyle = VERMILION; g.strokeStyle = VERMILION; g.lineWidth = r * 0.2; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  if (kind === 'wide') {
    g.rect(x - r * 0.64, y - r * 0.42, r * 1.28, r * 0.42); g.fill();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + r * 0.55); g.stroke();
  } else if (kind === 'fast') {
    for (const dx of [-0.42, 0.1]) { g.moveTo(x + dx * r, y - r * 0.42); g.lineTo(x + (dx + 0.4) * r, y); g.lineTo(x + dx * r, y + r * 0.42); }
    g.stroke();
  } else {
    g.moveTo(x - r * 0.5, y - r * 0.2); g.lineTo(x + r * 0.5, y - r * 0.2); g.lineTo(x + r * 0.36, y + r * 0.55); g.lineTo(x - r * 0.36, y + r * 0.55); g.closePath(); g.fill();
    g.beginPath(); g.arc(x, y - r * 0.2, r * 0.42, Math.PI, 0); g.stroke();
  }
}

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const mark = (who) => (sides ? sides[who] : who);
  // Each mark's colour, and whether it carries the ink dot.
  const hex = sides ? [CREAM, HOT] : P.map((p) => tokenInfo(p.token).hex), dot = sides ? [false, true] : P.map((p) => tokenInfo(p.token).shape === 'tile');
  const limit = QUICK ? F.LIMIT_QUICK : F.LIMIT;
  let s = null, shown = -1, rings = []; // shown: the second the list's tallies were last written; rings: buckets that just splashed

  const run = rounds(ctx, {
    label: 'The floor of small tiles with everyone on it, and above it a bar with everyone\'s share of the tiles. The line above it says what is happening.',
    rounds: 1,
    go: `Go! Roll over the floor to paint it. Most tiles after ${limit} seconds wins.`,
    tally: (id) => { const tiles = s ? s.count[mark(seat(id))] : 0; return `${tiles} ${tiles === 1 ? 'tile' : 'tiles'}`; },
    stats: (p, who) => ({ Tiles: s.count[mark(who)], Pickups: s.b[who].got }),
    view: (id) => { const who = seat(id); return { tiles: s ? s.count[mark(who)] : 0, ...(sides && { side: sides[who], mates: matesOf(P, sides, who) }) }; },
    begin() { s = F.newRound(P.length, sides, QUICK); shown = -1; rings = []; },
    step() {
      P.forEach((p, who) => { if (p.away) F.stick(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = F.step(s, STEP);
      if (ev.landed) { run.say.textContent = LANDS[ev.landed]; ctx.sound.play('tick'); }
      for (const [who, kind, x, y] of ev.took) {
        run.say.textContent = `${P[who].name} ${TAKES[kind]}`;
        ctx.sound.play(kind === 'bucket' ? 'burst' : 'pickup');
        if (kind === 'bucket') rings.push({ x, y, at: s.t });
        run.tell(P[who].id, { got: kind, buzz: 60 });
      }
      rings = rings.filter((ring) => s.t - ring.at < RING);
      if (Math.floor(s.t) !== shown) { shown = Math.floor(s.t); run.paintHud(); } // the tallies in the list, once a second
      return ev.over ? F.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const top = hgt * 0.14, box = inside(w, hgt - top, F.W / F.H), u = box.w / F.W, x0 = box.x, y0 = box.y + top, tile = F.TILE * u;
      const all = F.COLS * F.ROWS, bh = top * 0.5, by = y0 - top * 0.62, mid = x0 + box.w / 2;
      const dots = (from, to) => { g.fillStyle = INK; for (let x = from + bh / 2; x < to - bh * 0.2; x += bh) g.fillRect(x - bh * 0.12, by + bh * 0.38, bh * 0.24, bh * 0.24); };

      // The bar: the bare share is ink. The seconds left stand above its middle.
      g.font = `${top * 0.3}px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = CREAM;
      if (phase === 'play') { g.textAlign = 'center'; g.fillText(String(Math.max(1, Math.ceil(s.limit - s.t))), mid, y0 - top * 0.82); }
      g.fillStyle = INK; g.fillRect(x0, by, box.w, bh);
      if (sides) { // cream from the left, red with its dots from the right, and a notch at the half
        const cw = (box.w * s.count[0]) / all, rw = (box.w * s.count[1]) / all;
        g.fillStyle = CREAM;
        g.textAlign = 'left'; g.fillText(`${SHORT[0]} ${s.count[0]}`, x0, y0 - top * 0.82);
        g.textAlign = 'right'; g.fillText(`${SHORT[1]} ${s.count[1]}`, x0 + box.w, y0 - top * 0.82);
        g.fillRect(x0, by, cw, bh);
        g.fillStyle = HOT; g.fillRect(x0 + box.w - rw, by, rw, bh);
        dots(x0 + box.w - rw, x0 + box.w);
        g.fillStyle = INK; g.fillRect(mid - bh * 0.06, by, bh * 0.12, bh);
        g.fillStyle = CREAM; g.fillRect(mid - bh * 0.06, by - bh * 0.25, bh * 0.12, bh * 0.25);
      } else { // one stretch each, in seat order: the piece, then as much bar as that player has tiles
        const free = box.w - P.length * bh;
        let x = x0;
        P.forEach((p, who) => {
          const wide = bh + (free * s.count[who]) / all;
          g.fillStyle = hex[who]; g.fillRect(x, by, wide, bh);
          if (dot[who]) dots(x + bh, x + wide);
          drawToken(g, p, x + bh / 2, by + bh / 2, bh * 0.42, p.away ? 0.5 : 1);
          x += wide;
        });
      }

      // The floor: bare tiles are dark felt with a faint grid; a painted tile is a card on it.
      g.fillStyle = SHADOW; g.fillRect(x0, y0, box.w, box.h);
      g.strokeStyle = CHALK; g.lineWidth = 1;
      g.beginPath();
      for (let c = 0; c <= F.COLS; c++) { g.moveTo(x0 + c * tile, y0); g.lineTo(x0 + c * tile, y0 + box.h); }
      for (let r = 0; r <= F.ROWS; r++) { g.moveTo(x0, y0 + r * tile); g.lineTo(x0 + box.w, y0 + r * tile); }
      g.stroke();
      const gap = Math.max(0.5, tile * 0.05);
      hex.forEach((colour, m) => {
        g.fillStyle = colour;
        s.tiles.forEach((v, k) => { if (v === m) g.fillRect(x0 + (k % F.COLS) * tile + gap, y0 + Math.floor(k / F.COLS) * tile + gap, tile - gap * 2, tile - gap * 2); });
      });
      g.fillStyle = INK;
      s.tiles.forEach((v, k) => { if (dot[v]) g.fillRect(x0 + (k % F.COLS + 0.38) * tile, y0 + (Math.floor(k / F.COLS) + 0.38) * tile, tile * 0.24, tile * 0.24); });

      g.strokeStyle = INK;
      for (const ring of rings) { // a bucket: a ring that opens out
        const age = (s.t - ring.at) / RING;
        g.globalAlpha = 1 - age; g.lineWidth = Math.max(2, u * 0.08);
        g.beginPath(); g.arc(x0 + ring.x * u, y0 + ring.y * u, F.SPLASH * u * Math.min(1, age * 2), 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 1;
      for (const p of s.down) { // a pickup: a cream disc with its sign
        const x = x0 + p.x * u, y = y0 + p.y * u, r = p.r * u;
        g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = Math.max(2, r * 0.12);
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        glyph(g, p.kind, x, y, r);
      }
      s.b.forEach((b, who) => {
        const x = x0 + b.x * u, y = y0 + b.y * u, r = b.r * u, alpha = P[who].away ? 0.5 : 1;
        // The roller: a ring as wide as it paints, broken while the piece has speed. Cream under ink, so it shows on any tile.
        g.beginPath(); g.arc(x, y, F.reachOf(b) * u, 0, Math.PI * 2);
        g.strokeStyle = CREAM; g.lineWidth = Math.max(4, u * 0.1); g.stroke();
        g.setLineDash(b.fast > 0 ? [u * 0.25, u * 0.15] : []);
        g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.05); g.stroke();
        g.setLineDash([]);
        if (sides) drawBand(g, sides[who], x, y, r, alpha);
        drawToken(g, P[who], x, y, r, alpha);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who >= 0 && s && msg && typeof msg === 'object' && Array.isArray(msg.s)) F.stick(s, who, msg.s[0], msg.s[1]);
  });

  return { sync: run.sync, stop: run.stop };
}
