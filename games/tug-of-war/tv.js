// Tug of War on the TV: one rope across the felt with a flag in the middle, and a team at each end. Each phone
// has two buttons, one for each hand; tap them in turn to pull. Pull the flag over your line to take the round.
import { QUICK } from '../../kit/pieces.js';
import { rounds, drawToken, drawBand, STEP, CREAM, INK, WOOD, FONT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as T from './rules.js';

const LINE = QUICK ? 0.5 : 1; // how far the flag must be pulled
const LIMIT = QUICK ? 8 : 40; // seconds: then the side the flag is on takes the round
const HOT = '#f0745a'; // the accent as it is on the felt (--accent on the TV, in kit/ui.css)
const CHALK = 'rgba(246, 239, 221, .45)';

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const away = (who) => P[who].away;
  const sides = ctx.sides ?? P.map((_, who) => who % 2); // 0: the Cream team, which pulls left; 1: the Red team, which pulls right
  const place = sides.map((side, who) => sides.slice(0, who).filter((x) => x === side).length); // each player's place in the team's line
  let s = null, lead = -1, won = null; // lead: the side that is ahead, or -1; won: the side that took the round, -1 when shared

  const run = rounds(ctx, {
    label: 'The rope, with the flag in the middle of it and a team at each end. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Pull! Left hand, right hand, in turn.',
    view: (id) => ({ side: sides[seat(id)], mates: matesOf(P, sides, seat(id)), won }),
    begin() { s = T.newRound(sides, LINE); lead = -1; won = null; },
    step(t) {
      const side = T.step(s, STEP, away);
      if (side < 0 && t < LIMIT) {
        const far = Math.abs(s.x) / s.line; // the line changes only when the flag has clearly moved, not at every twitch
        const now = far < 0.03 ? -1 : far > 0.1 ? (s.x < 0 ? 0 : 1) : lead;
        if (now !== lead) { lead = now; run.say.textContent = lead < 0 ? 'Level. Pull!' : `The ${TEAMS[lead]} is ahead.`; }
        return null;
      }
      const order = T.order(s);
      won = order.length > 1 ? sides[order[0][0]] : -1; // rounds() says which team took it
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const per = Math.max(...place) + 1; // the bigger team
      const r = Math.min(hgt * 0.1, w * 0.04, (w * 0.2) / (per + 1)), gap = r * 1.5, first = r * 3; // a piece; from one to the next; from the flag to the first
      const reach = Math.min(w * 0.2, w / 2 - r * 1.7 - (per - 1) * gap - first); // from the middle to a win line: the last piece stays on the screen
      const mid = w / 2, rope = hgt * 0.56, flag = mid + (s.x / s.line) * reach;
      g.strokeStyle = CHALK; g.lineWidth = Math.max(2, hgt * 0.006); // chalk on the felt: the centre line, broken, and the two win lines
      g.setLineDash([hgt * 0.03, hgt * 0.03]);
      g.beginPath(); g.moveTo(mid, hgt * 0.2); g.lineTo(mid, hgt * 0.95); g.stroke();
      g.setLineDash([]);
      g.beginPath();
      for (const way of [-1, 1]) { g.moveTo(mid + way * reach, hgt * 0.2); g.lineTo(mid + way * reach, hgt * 0.95); }
      g.stroke();
      g.fillStyle = CREAM; g.font = `${hgt * 0.07}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(TEAMS[0], w * 0.25, hgt * 0.09); g.fillText(TEAMS[1], w * 0.75, hgt * 0.09);
      if (phase === 'play' && LIMIT - s.t < 10) g.fillText(String(Math.ceil(LIMIT - s.t)), mid, hgt * 0.09); // the last seconds, counted down
      g.fillStyle = INK; g.fillRect(0, rope - r * 0.25, w, r * 0.5); // the rope: wood colour with an ink edge
      g.fillStyle = WOOD; g.fillRect(0, rope - r * 0.18, w, r * 0.36);
      g.strokeStyle = 'rgba(28, 26, 22, .5)'; g.lineWidth = Math.max(1, r * 0.05); // its twist moves with it, so the pull shows
      g.beginPath();
      for (let x = (flag % r) - r; x < w + r; x += r) { g.moveTo(x - r * 0.12, rope + r * 0.18); g.lineTo(x + r * 0.12, rope - r * 0.18); }
      g.stroke();
      g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * 0.07); // the flag: a ribbon tied round the rope
      g.beginPath(); g.moveTo(flag - r * 0.5, rope - r * 0.32); g.lineTo(flag + r * 0.5, rope - r * 0.32); g.lineTo(flag + r * 0.5, rope + r * 2.4);
      g.lineTo(flag, rope + r * 1.8); g.lineTo(flag - r * 0.5, rope + r * 2.4); g.closePath(); g.fill(); g.stroke();
      P.forEach((p, who) => { // the teams stand along the rope, in turn above and below it, and lean back when they pull
        const way = sides[who] ? 1 : -1, i = place[who], lean = Math.min(1, s.hands[who].pull / 4);
        g.save();
        g.translate(flag + way * (first + i * gap + lean * r * 0.3), rope + (i % 2 ? r : -r) * 1.05);
        g.rotate(way * lean * 0.45);
        drawBand(g, sides[who], 0, 0, r * 0.85, p.away ? 0.5 : 1); // a snug band: the pieces stand close together
        drawToken(g, p, 0, 0, r, p.away ? 0.5 : 1);
        g.restore();
      });
    },
  });

  ctx.onInput((id, msg) => {
    if (!s || !msg || typeof msg !== 'object' || run.phase !== 'play') return;
    if (T.tap(s, seat(id), msg.h, performance.now()) === 'slip') run.tell(id, { buzz: 60 }); // the phone shakes: that hand slipped
  });

  return { sync: run.sync, stop: run.stop };
}
