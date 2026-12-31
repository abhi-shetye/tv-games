// Holi on the TV: a floor of tiles and two teams with colour balloons. A balloon paints the tiles where it bursts.
// Cream tiles are plain; the Red team's tiles carry an ink mark, so the teams differ by more than colour.
// The bar above the floor shows each team's share. The rules are in rules.js.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, HOT, SHADOW, FONT } from '../../kit/stage.js';
import { TEAMS, SHORT, matesOf } from '../../kit/teams.js';
import * as H from './rules.js';

const LIMIT = QUICK ? 8 : H.LIMIT; // seconds: the game
const RING = 0.4; // seconds that a burst's ring shows
const CHALK = 'rgba(246, 239, 221, .14)';

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, won = null, lead = -1, rings = [], soundAt = 0, hudAt = 0, shown = ''; // won: the side that won, -1 for a draw

  const run = rounds(ctx, {
    label: 'The floor of tiles with both teams on it, a dot under each piece for every balloon in hand, and above the floor a bar with each team\'s share of the tiles. The line above it says what is happening.',
    rounds: 1,
    go: 'Go! Throw balloons to paint the floor.',
    tally: (id) => `${s ? s.count[sides[seat(id)]] : 0} tiles`,
    stats: (p, who) => ({ Tiles: s.count[sides[who]], Soaked: s.players[who].soaked }),
    view: (id) => { const who = seat(id); return { side: sides[who], mates: matesOf(P, sides, who), have: s ? s.players[who].have : H.MAX, won, tiles: s ? s.count : [0, 0] }; },
    begin() { s = H.newRound(sides, LIMIT); won = null; lead = -1; rings = []; soundAt = 0; hudAt = 0; shown = ''; },
    step(t) {
      P.forEach((p, who) => { if (p.away) H.steer(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = H.step(s, STEP);
      rings = rings.filter((ring) => s.t - ring.at < RING);
      for (const b of ev.burst) {
        rings.push({ x: b.x, y: b.y, at: s.t });
        b.hit.forEach((who) => run.tell(P[who].id, { buzz: 150 })); // soaked: the phone shakes
      }
      if (ev.burst.length && t - soundAt > 0.12) { soundAt = t; ctx.sound.play('burst'); }
      ev.refilled.forEach((who) => { if (s.players[who].have === 1) run.tell(P[who].id); }); // the phone only shows whether there is one to throw
      const diff = s.count[0] - s.count[1], now = Math.abs(diff) < 8 ? lead : diff > 0 ? 0 : 1; // a few tiles either way is not a lead
      if (now !== lead) { lead = now; run.say.textContent = `The ${TEAMS[lead]} is ahead.`; }
      if (t - hudAt >= 1 && s.count.join() !== shown) { hudAt = t; shown = s.count.join(); run.paintHud(); } // the list shows the tiles, at most once a second
      const order = H.over(s);
      if (!order) return null;
      won = order.length > 1 ? sides[order[0][0]] : -1; // rounds() says which team won; the tiles are in the bar and the list
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const top = hgt * 0.1, box = inside(w, hgt - top, H.W / H.H), u = box.w / H.W, x0 = box.x, y0 = box.y + top, tile = H.TILE * u;
      const X = (x) => x0 + x * u, Y = (y) => y0 + y * u;

      // The share bar: cream from the left, red (with its marks) from the right, and a notch at the half.
      const bh = top * 0.3, by = y0 - top * 0.42, all = H.COLS * H.ROWS, mid = x0 + box.w / 2, redW = (box.w * s.count[1]) / all;
      g.font = `${top * 0.4}px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = CREAM;
      g.textAlign = 'left'; g.fillText(`${SHORT[0]} ${s.count[0]}`, x0, y0 - top * 0.72);
      g.textAlign = 'right'; g.fillText(`${SHORT[1]} ${s.count[1]}`, x0 + box.w, y0 - top * 0.72);
      if (phase === 'play') { g.textAlign = 'center'; g.fillText(String(Math.max(1, Math.ceil(LIMIT - s.t))), mid, y0 - top * 0.72); } // seconds left
      g.fillRect(mid - bh * 0.08, by - bh * 0.3, bh * 0.16, bh * 1.6);
      g.fillStyle = INK; g.fillRect(x0, by, box.w, bh);
      g.fillStyle = CREAM; g.fillRect(x0, by, (box.w * s.count[0]) / all, bh);
      g.fillStyle = HOT; g.fillRect(x0 + box.w - redW, by, redW, bh);
      g.fillStyle = INK;
      for (let x = x0 + box.w - bh / 2; x > x0 + box.w - redW + bh * 0.2; x -= bh) g.fillRect(x - bh * 0.14, by + bh * 0.36, bh * 0.28, bh * 0.28);
      g.fillRect(mid - bh * 0.08, by, bh * 0.16, bh);

      // The floor: bare tiles are dark felt with a faint grid; a painted tile is a card on it.
      g.fillStyle = SHADOW; g.fillRect(x0, y0, box.w, box.h);
      g.strokeStyle = CHALK; g.lineWidth = 1;
      g.beginPath();
      for (let c = 0; c <= H.COLS; c++) { g.moveTo(x0 + c * tile, y0); g.lineTo(x0 + c * tile, y0 + box.h); }
      for (let r = 0; r <= H.ROWS; r++) { g.moveTo(x0, y0 + r * tile); g.lineTo(x0 + box.w, y0 + r * tile); }
      g.stroke();
      const gap = Math.max(0.5, tile * 0.05), each = (side, fn) => s.tiles.forEach((v, k) => { if (v === side) fn(x0 + (k % H.COLS) * tile, y0 + Math.floor(k / H.COLS) * tile); });
      g.fillStyle = CREAM; each(0, (x, y) => g.fillRect(x + gap, y + gap, tile - gap * 2, tile - gap * 2));
      g.fillStyle = HOT; each(1, (x, y) => g.fillRect(x + gap, y + gap, tile - gap * 2, tile - gap * 2));
      g.fillStyle = INK; each(1, (x, y) => g.fillRect(x + tile * 0.38, y + tile * 0.38, tile * 0.24, tile * 0.24));

      g.strokeStyle = INK;
      for (const ring of rings) { // a burst: a ring that opens out
        const age = (s.t - ring.at) / RING;
        g.globalAlpha = 1 - age; g.lineWidth = Math.max(2, u * 0.08);
        g.beginPath(); g.arc(X(ring.x), Y(ring.y), H.SPLASH * u * Math.min(1, age * 2), 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 1;
      s.players.forEach((p, who) => {
        const x = X(p.x), y = Y(p.y), r = p.r * u, alpha = P[who].away ? 0.5 : 1;
        if (H.slow(s, who)) { // soaked: a splat in the other team's colour under the piece
          g.fillStyle = p.side ? CREAM : HOT; g.lineWidth = Math.max(1.5, r * 0.08);
          g.beginPath();
          for (let k = 0; k < 16; k++) g.lineTo(x + Math.cos((k * Math.PI) / 8) * r * (k % 2 ? 1.6 : 2.2), y + Math.sin((k * Math.PI) / 8) * r * (k % 2 ? 1.6 : 2.2));
          g.closePath(); g.fill(); g.stroke();
        }
        drawBand(g, p.side, x, y, r, alpha);
        drawToken(g, P[who], x, y, r, alpha);
        g.fillStyle = CREAM; g.lineWidth = Math.max(1, r * 0.07); // the balloons in hand: a dot for each, under the piece
        for (let k = 0; k < p.have; k++) { g.beginPath(); g.arc(x + (k - (p.have - 1) / 2) * r * 0.62, y + r * 2, r * 0.24, 0, Math.PI * 2); g.fill(); g.stroke(); }
      });
      g.lineWidth = Math.max(1.5, u * 0.035);
      for (const b of s.balloons) { // a balloon in the air: it rises and comes down on its spot
        const k = Math.min(1, (s.t - b.at) / H.FLIGHT), up = Math.sin(k * Math.PI);
        const x = X(b.fx + (b.x - b.fx) * k), y = Y(b.fy + (b.y - b.fy) * k) - up * u * 0.6, r = (0.2 + up * 0.1) * u;
        g.fillStyle = b.side ? HOT : CREAM;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        if (b.side) { g.fillStyle = INK; g.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6); }
      }
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) H.steer(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && H.lob(s, who) && !s.players[who].have) run.tell(id); // that was the last one
  });

  return { sync: run.sync, stop: run.stop };
}
