// Keep It Up on the TV: everyone plays together. Balloons drift down and every player has a hand along the
// bottom to bounce them up again. Three balloons may land; the room's bounces count, and each player's own
// bounces rank the game.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, WOOD, HOT, FONT } from '../../kit/stage.js';
import * as R from './rules.js';

const LIMIT = QUICK ? 8 : R.LIMIT; // seconds
const STORE = 'tvg.keepitup.best'; // the most bounces a room has made on this TV
const LOW = 5.5; // units from the top: a balloon on its way down below this is marked

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const count = (n) => `${n} ${n === 1 ? 'bounce' : 'bounces'}`;
  let s = null, best = 0, record = false, soundAt = 0, paintedAt = 0, stale = false, said = false;
  try { best = Number(localStorage.getItem(STORE)) || 0; } catch { /* private mode: the best starts at nothing */ }

  const run = rounds(ctx, {
    label: 'Balloons in the air over a row of hands. The line above it says what is happening.',
    rounds: 1,
    go: 'Go! Keep the balloons up. A hand rests for a second after a bounce.',
    tally: (id) => count(s?.hands[seat(id)]?.n ?? 0),
    stats: (p) => ({ Bounces: s.hands[seat(p.id)].n, 'Room total': R.total(s) }),
    view: (id) => (s ? { lives: s.lives, mine: s.hands[seat(id)]?.n ?? 0, room: R.total(s), record } : {}),
    begin() { s = R.newGame(P.length, LIMIT); },
    step(t) {
      const e = R.step(s, STEP);
      if (e.added && t > 1) { run.say.textContent = e.added > 1 ? `${e.added} more balloons.` : 'One more balloon.'; ctx.sound.play('pickup'); }
      if (e.bounced.length) {
        if (t - soundAt > 0.08) { soundAt = t; ctx.sound.play('bump'); }
        e.bounced.forEach((who) => run.tell(P[who].id, { buzz: 30 }));
        stale = true;
      }
      if (e.landed) {
        run.say.textContent = s.lives ? `A balloon landed. ${s.lives} ${s.lives === 1 ? 'life' : 'lives'} left.` : 'A balloon landed. That was the last life.';
        ctx.sound.play('out');
        run.tellAll();
      }
      if (stale && t - paintedAt > 0.5) { paintedAt = t; stale = false; run.paintHud(); } // the list of bounces, twice a second at most
      if (!R.over(s)) return null;
      if (R.total(s) > best) {
        record = true;
        best = R.total(s);
        try { localStorage.setItem(STORE, String(best)); } catch { /* private mode: the best lasts for this game */ }
      }
      return R.order(s).map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const room = R.total(s), done = phase === 'pause' || phase === 'over';
      if (done && !said) { // the room's result is the news; the kit's own line names only who bounced most
        said = true;
        const top = R.order(s)[0].map((who) => P[who].name);
        run.say.textContent = `The room made ${count(room)}${record ? ', a new best for this TV' : ''}. ${top.join(' and ')} made the most.`;
      }
      const box = inside(w, hgt, R.W / R.H), u = box.w / R.W;
      const X = (v) => box.x + v * u, Y = (v) => box.y + v * u;
      const edge = Math.max(1.5, u * 0.04);
      const words = (text, x, y, size, align = 'center') => {
        g.font = `${size}px ${FONT}`;
        g.textAlign = align;
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = Math.max(2, size * 0.16);
        g.strokeStyle = INK;
        g.fillStyle = CREAM;
        g.strokeText(text, x, y);
        g.fillText(text, x, y);
      };
      const balloon = (x, y, r, fill) => { // an oval with a knot under it; fill null: only its outline (a life that is gone)
        g.lineWidth = edge;
        g.strokeStyle = fill ? INK : CREAM;
        g.beginPath(); g.ellipse(x, y, r * 0.85, r, 0, 0, Math.PI * 2);
        if (fill) { g.fillStyle = fill; g.fill(); }
        g.stroke();
        if (!fill) return;
        g.beginPath(); g.moveTo(x, y + r); g.lineTo(x - r * 0.2, y + r * 1.28); g.lineTo(x + r * 0.2, y + r * 1.28); g.closePath(); g.fill(); g.stroke();
      };

      g.lineWidth = edge;
      g.strokeStyle = INK;
      g.fillStyle = WOOD;
      g.fillRect(box.x, Y(R.H - 0.12), box.w, 0.12 * u); // the floor
      g.strokeRect(box.x, Y(R.H - 0.12), box.w, 0.12 * u);
      P.forEach((p, who) => { // a hand that rests after a bounce has sunk a little, and comes back up
        const hand = s.hands[who];
        drawToken(g, p, X(hand.x), Y(R.HAND_Y + (0.25 * hand.rest) / R.REST), s.r * u, p.away || hand.rest ? 0.5 : 1);
      });
      for (const b of s.balloons) {
        g.strokeStyle = CREAM; // its string
        g.lineWidth = Math.max(1, u * 0.03);
        g.beginPath(); g.moveTo(X(b.x), Y(b.y + R.BALLOON)); g.quadraticCurveTo(X(b.x + 0.18), Y(b.y + R.BALLOON + 0.3), X(b.x), Y(b.y + R.BALLOON + 0.6)); g.stroke();
        balloon(X(b.x), Y(b.y), R.BALLOON * u, b.vy > 0 && b.y > LOW ? HOT : CREAM); // low and coming down: the one to go for
      }
      words(count(room), X(0.3), Y(0.6), 0.55 * u, 'left');
      words(`Best ${Math.max(best, room)}`, X(R.W - 0.3), Y(0.6), 0.55 * u, 'right');
      for (let k = 0; k < R.LIVES; k++) balloon(X(R.W / 2 + (k - 1) * 0.8), Y(0.55), 0.3 * u, k < s.lives ? CREAM : null); // the lives: a balloon for each one left
      if (done) {
        words(count(room), X(R.W / 2), Y(3.6), 1.3 * u);
        words(record ? 'A new best for this TV' : `The best on this TV is ${best}`, X(R.W / 2), Y(5), 0.6 * u);
      }
    },
  });

  ctx.onInput((id, msg) => {
    if (s && msg && typeof msg === 'object') R.reach(s, seat(id), msg.p); // where the finger is: noted at any time
  });

  return { sync: run.sync, stop: run.stop };
}
