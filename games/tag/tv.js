// Tag on the TV: three rounds on one chalked floor, a different game of tag each. Hot Coal (pass it on before it
// burns out), Catch (everyone caught becomes a catcher) and Freeze (a touch freezes, a friend's touch thaws).
// A star behind a piece marks whoever is "it".
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, INK, PRINT, HOT, FONT } from '../../kit/stage.js';
import * as T from './rules.js';

const NAMES = { coal: 'Hot Coal', catch: 'Catch', freeze: 'Freeze' };
const GO = {
  coal: 'Go! A touch passes the coal. Whoever holds it when it burns out is out.',
  catch: 'Go! Everyone caught becomes a catcher. The last one free wins.',
  freeze: 'Go! A catcher\'s touch freezes a runner. A free runner\'s touch thaws one.',
};
const CHALK = 'rgba(246, 239, 221, .45)';

export default function start(ctx) {
  const P = ctx.players, cast = T.cast(P.length);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const name = (who) => P[who].name;
  let s = null, ticked = 0, res = ''; // ticked: the last second of the coal that was sounded; res: how Freeze ended, for the phones

  const run = rounds(ctx, {
    label: 'The floor with everyone on it. A star marks the coal\'s holder or a catcher. The line above it says what is happening.',
    rounds: QUICK ? 1 : T.KINDS.length,
    get go() { return GO[s.kind]; },
    out: (id) => !!s?.b[seat(id)].out,
    view: (id) => { const b = s?.b[seat(id)]; return b ? { kind: s.kind, it: b.it, out: b.out, frozen: b.frozen, caught: b.caughtAt >= 0, res } : {}; },
    begin(round) {
      const kind = T.KINDS[round - 1], old = s;
      s = T.newRound(P.length, kind, cast[kind], QUICK);
      if (old) s.b.forEach((b, who) => T.stick(s, who, old.b[who].sx, old.b[who].sy)); // a thumb that never left its stick still counts
      ticked = 0;
      res = '';
      const its = cast[kind].map(name);
      const line = `${QUICK ? '' : `Round ${round} of ${T.KINDS.length}: `}${NAMES[kind]}. ${namesText(its)} ${kind === 'coal' ? 'holds the coal' : its.length > 1 ? 'catch' : 'catches'}.`;
      queueMicrotask(() => { run.say.textContent = line; }); // rounds() writes its own line first
    },
    step() {
      P.forEach((p, who) => { if (p.away) T.stick(s, who, 0, 0); }); // a phone that dropped out stands still
      const ev = T.step(s, STEP);
      if (ev.passed) {
        const [from, to] = ev.passed;
        run.say.textContent = `${name(to)} has the coal.`;
        ctx.sound.play('bump');
        run.tell(P[from].id);
        run.tell(P[to].id, { buzz: 200 });
      }
      if (ev.burned !== null) {
        run.say.textContent = `The coal burns out. ${name(ev.burned)} is out.${s.holder < 0 ? '' : ` ${name(s.holder)} has a new one.`}`;
        ctx.sound.play('burst');
        ticked = 0;
        run.tell(P[ev.burned].id, { buzz: 400 });
        if (s.holder >= 0) run.tell(P[s.holder].id, { buzz: 200 });
        run.paintHud();
      }
      if (s.kind === 'coal' && s.fuse > 0 && s.fuse < 3 && Math.ceil(s.fuse) !== ticked) { ticked = Math.ceil(s.fuse); ctx.sound.play('tick'); } // the last three seconds
      for (const [list, verb, sound, buzz] of [[ev.caught, 'catches', 'out', 200], [ev.frozen, 'freezes', 'skid', 200], [ev.thawed, 'thaws', 'pickup', 60]]) {
        for (const [by, who] of list) {
          run.say.textContent = `${name(by)} ${verb} ${name(who)}.`;
          ctx.sound.play(sound);
          run.tell(P[who].id, { buzz });
        }
      }
      if (!ev.order) return null;
      if (s.kind === 'freeze') { // two sides, not a list of names
        res = s.b[ev.order[0][0]].it ? 'Everyone is frozen. The catchers win.' : 'Time is up. The runners win.';
        const line = res;
        queueMicrotask(() => { run.say.textContent = line; });
      }
      return ev.order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, T.W / T.H), u = box.w / T.W, chalk = Math.max(2, u * 0.05);
      g.strokeStyle = CHALK; g.lineWidth = chalk; // a playground chalked on the felt
      g.strokeRect(box.x + chalk / 2, box.y + chalk / 2, box.w - chalk, box.h - chalk);
      g.beginPath(); g.arc(box.x + box.w / 2, box.y + box.h / 2, u * 1.4, 0, Math.PI * 2); g.stroke();
      if (phase === 'play' && s.kind !== 'coal') { // the seconds left: in Freeze they decide the round
        g.fillStyle = CHALK; g.font = `${u * 0.7}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(Math.max(0, Math.ceil(s.limit - s.t))), box.x + box.w / 2, box.y + u * 0.75);
      }
      s.b.forEach((b, who) => {
        if (b.out) return;
        const x = box.x + b.x * u, y = box.y + b.y * u, r = b.r * u, edge = Math.max(1.5, r * 0.1);
        g.strokeStyle = INK; g.lineWidth = edge;
        if (b.frozen) { // a block of ice round the piece
          g.fillStyle = PRINT;
          g.beginPath(); g.roundRect(x - r * 1.45, y - r * 1.45, r * 2.9, r * 2.9, r * 0.3); g.fill(); g.stroke();
        }
        if (b.it) { // the star: a shape as well as a colour
          g.fillStyle = HOT;
          g.beginPath();
          for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2, d = r * (k % 2 ? 1.3 : 1.7); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
          g.closePath(); g.fill(); g.stroke();
        }
        if (who === s.holder) { // the coal's fuse: a ring that burns away
          const end = -Math.PI / 2 + Math.max(0, s.fuse / s.full) * Math.PI * 2;
          g.beginPath(); g.arc(x, y, r * 2.1, -Math.PI / 2, end); g.lineWidth = r * 0.34; g.stroke();
          g.beginPath(); g.arc(x, y, r * 2.1, -Math.PI / 2, end); g.lineWidth = r * 0.2; g.strokeStyle = HOT; g.stroke();
        }
        drawToken(g, P[who], x, y, r, b.frozen ? 0.6 : P[who].away ? 0.5 : 1);
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who >= 0 && s && msg && typeof msg === 'object' && Array.isArray(msg.s)) T.stick(s, who, msg.s[0], msg.s[1]);
  });

  return { sync: run.sync, stop: run.stop };
}
