// Sheep Dog on the TV: the meadow, the flock, and a dog and a pen for every player. One match: when the time is
// up, the pen with most sheep wins.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, PRINT, WOOD, HOT, FONT } from '../../kit/stage.js';
import * as S from './rules.js';

const CHALK = 'rgba(246, 239, 221, .45)';
const TELL = 15; // steps between two looks at the pens: the list and the phones hear a new count four times a second at most
const RING = 0.4; // seconds a bark's ring shows
const SIGN = 0.38; // half the side of a pen's sign, units

export default function start(ctx) {
  const P = ctx.players, seat = (id) => P.findIndex((p) => p.id === id);
  let s = null, told = [], lead = '', looks = 0; // told: the counts last sent; lead: the names in the lead when the line last spoke
  const sheepOf = (id) => (s ? s.count[seat(id)] : 0);

  // The counts move all the time, so the list, the phones and the line follow them a few times a second.
  function news() {
    const changed = P.filter((_, who) => s.count[who] !== told[who]);
    if (!changed.length) return;
    if (s.count.some((k, who) => k > told[who])) ctx.sound.play('pickup');
    told = [...s.count];
    run.paintHud();
    changed.forEach((p) => run.tell(p.id));
    const best = Math.max(...s.count), names = best ? P.filter((_, who) => s.count[who] === best).map((p) => p.name) : [];
    if (names.join() === lead) return; // the line changes when the lead changes hands, not with every sheep
    lead = names.join();
    run.say.textContent = !names.length ? 'Every pen is empty.' : names.length > 1 ? `${namesText(names)} are level with ${best} sheep.` : `${names[0]} leads with ${best} sheep.`;
  }

  const run = rounds(ctx, {
    label: 'The meadow with the sheep, the dogs and a pen for each player. The line above it says what is happening.',
    rounds: 1,
    go: 'Go! Sheep run from a dog. Drive them into your own pen.',
    tally: (id) => `${sheepOf(id)} sheep`,
    stats: (p) => ({ Sheep: sheepOf(p.id) }),
    view: (id) => ({ sheep: sheepOf(id) }),
    begin() { s = S.newRound(P.length, QUICK); told = [...s.count]; lead = ''; looks = 0; },
    step() {
      P.forEach((p, who) => { if (p.away) S.drive(s, who, 0, 0); }); // a phone that dropped out: its dog stands still
      const { done } = S.step(s, STEP);
      if (done) return S.order(s).map((group) => group.map((who) => P[who].id));
      if (++looks % TELL === 0) news();
      return null;
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, S.W / S.H), u = box.w / S.W, X = (x) => box.x + x * u, Y = (y) => box.y + y * u;
      const disc = (x, y, r) => { g.beginPath(); g.arc(X(x), Y(y), r * u, 0, Math.PI * 2); };
      const block = (x0, y0, x1, y1) => { g.fillRect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u); g.strokeRect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u); };
      g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.05); g.strokeRect(box.x, box.y, box.w, box.h); // the meadow is the felt itself, with a chalk line round it
      if (phase === 'play' && s.limit - s.t < 10) { // the last seconds, counted down in the grass
        g.fillStyle = CHALK; g.font = `${u * 2.4}px ${FONT}`;
        g.fillText(String(Math.ceil(s.limit - s.t)), X(S.W / 2), Y(S.H / 2));
      }
      for (const pen of s.pens) { // a pen: pale ground between two wooden fences
        g.globalAlpha = 0.16; g.fillStyle = PRINT; g.fillRect(X(pen.x0), Y(pen.y0), (pen.x1 - pen.x0) * u, (pen.y1 - pen.y0) * u); g.globalAlpha = 1;
        g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.03);
        for (const fence of pen.fences) block(...fence);
      }
      for (const sh of s.sheep) { // a sheep: a cream fleece, and an ink head that looks the way it runs
        g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = Math.max(1, u * 0.03);
        disc(sh.x, sh.y, S.SHEEP); g.fill(); g.stroke();
        g.fillStyle = INK; disc(sh.x + Math.cos(sh.a) * S.SHEEP * 0.75, sh.y + Math.sin(sh.a) * S.SHEEP * 0.75, S.SHEEP * 0.45); g.fill();
      }
      s.dogs.forEach((d, who) => {
        const since = s.t - d.barkedAt;
        if (since < RING) { // a bark: a ring that runs out as far as the bark carries
          g.strokeStyle = HOT; g.lineWidth = Math.max(2, u * 0.07); g.globalAlpha = 1 - since / RING;
          disc(d.x, d.y, S.DOG + (S.BARK_REACH - S.DOG) * (since / RING)); g.stroke(); g.globalAlpha = 1;
        }
        drawToken(g, P[who], X(d.x), Y(d.y), S.DOG * u, P[who].away ? 0.5 : 1);
      });
      s.pens.forEach((pen, who) => { // two wooden signs outside the gate posts: whose pen it is, and how many sheep are in it
        const y = pen.top ? pen.y1 - SIGN : pen.y0 + SIGN, left = pen.x0 - SIGN - S.FENCE / 2, right = pen.x1 + SIGN + S.FENCE / 2;
        g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.03);
        for (const x of [left, right]) block(x - SIGN, y - SIGN, x + SIGN, y + SIGN);
        drawToken(g, P[who], X(left), Y(y), u * 0.3);
        g.fillStyle = INK; g.font = `${u * 0.5}px ${FONT}`;
        g.fillText(String(s.count[who]), X(right), Y(y + 0.03));
      });
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) S.drive(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && S.bark(s, who)) { ctx.sound.play('bump'); run.tell(id, { cool: S.BARK_WAIT }); }
  });

  return { sync: run.sync, stop: run.stop };
}
