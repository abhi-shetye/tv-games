// Rock Fall on the TV: rocks rain into the field, few and slow at first, then more, faster and bigger.
// Touch one and you are out. The last piece in takes the round.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, SHADOW } from '../../kit/stage.js';
import * as R from './rules.js';

const FROM = QUICK ? 40 : 0; // how far into the rain a round starts: QUICK starts in the heavy rain
const LIMIT = FROM + (QUICK ? 10 : 60); // by then nobody is left; if some are, they share the round
const MARK = 'rgba(28, 26, 22, .3)'; // the faint ink mark of a rock that is about to come in

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  let s = null;

  const run = rounds(ctx, {
    label: 'The field with the falling rocks. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Go! Dodge the rocks.',
    out: (id) => !!s && !s.pieces[seat(id)]?.alive,
    view: (id) => ({ alive: !!s.pieces[seat(id)]?.alive }),
    begin() {
      const old = s?.pieces;
      s = R.newRound(P.length, FROM);
      old?.forEach((p, who) => R.steer(s, who, p.sx, p.sy)); // a stick that is held over the count still counts at "Go"
    },
    step() {
      P.forEach((p, who) => { if (p.away) R.steer(s, who, 0, 0); }); // a phone that dropped out stands still
      const { died } = R.step(s, STEP);
      if (died.length) {
        run.say.textContent = `${died.map((who) => P[who].name).join(' and ')} ${died.length > 1 ? 'are' : 'is'} out.`;
        ctx.sound.play('out');
        died.forEach((who) => run.tell(P[who].id, { buzz: 200 }));
        run.paintHud();
      }
      return R.over(s, LIMIT) ? R.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const pad = Math.min(w, hgt) * 0.02, box = inside(w - pad * 2, hgt - pad * 2, R.W / R.H), u = box.w / R.W, x0 = box.x + pad, y0 = box.y + pad;
      const piece = (p, who) => drawToken(g, P[who], x0 + p.x * u, y0 + p.y * u, R.BODY * u, p.alive ? (P[who].away ? 0.5 : 1) : Math.max(0.25, 1 - (s.t - p.outAt) * 2));
      g.fillStyle = SHADOW; g.fillRect(x0 + u * 0.1, y0 + u * 0.14, box.w, box.h);
      g.fillStyle = CREAM; g.fillRect(x0, y0, box.w, box.h);
      g.save();
      g.beginPath(); g.rect(x0, y0, box.w, box.h); g.clip(); // a rock shows only where it is over the sheet
      s.pieces.forEach((p, who) => { if (!p.alive) piece(p, who); }); // a piece that is out fades where it was hit
      for (const rock of s.rocks) {
        const cx = x0 + rock.x * u, cy = y0 + rock.y * u, r = rock.r * u;
        if (R.waiting(rock)) { // its mark, on the edge it will come in by
          g.fillStyle = MARK;
          if (rock.vy) g.fillRect(cx - r, y0, r * 2, u * 0.2); else g.fillRect(rock.vx > 0 ? x0 : x0 + box.w - u * 0.2, cy - r, u * 0.2, r * 2);
          continue;
        }
        g.fillStyle = INK; // a lump: nine corners, some of them pulled in, turning slowly
        g.beginPath();
        for (let k = 0; k < 9; k++) {
          const a = rock.shape + s.t * rock.spin + k * 0.698, far = (rock.shape >> k) & 1 ? r : r * 0.88;
          g.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
        }
        g.fill();
      }
      g.restore();
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.04); g.strokeRect(x0, y0, box.w, box.h);
      s.pieces.forEach((p, who) => { if (p.alive) piece(p, who); });
    },
  });

  ctx.onInput((id, msg) => {
    if (s && msg && typeof msg === 'object' && Array.isArray(msg.s)) R.steer(s, seat(id), msg.s[0], msg.s[1]);
  });

  return { sync: run.sync, stop: run.stop };
}
