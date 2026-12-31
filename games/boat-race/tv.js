// Boat Race on the TV: two snake boats race from left to right, the Cream team's above and the Red team's below,
// with a drum between them. A ring closes on the drum with every beat; each phone has one button, Row.
import { QUICK } from '../../kit/pieces.js';
import { rounds, inside, drawToken, drawBand, STEP, CREAM, INK, WOOD, HOT, FONT } from '../../kit/stage.js';
import { TEAMS, SHORT, membersOf, matesOf } from '../../kit/teams.js';
import * as T from './rules.js';

const CHALK = 'rgba(246, 239, 221, .45)';
const WAVES = [[1.2, 0.5], [4.6, 3.1], [7.6, 0.4], [10.6, 3.0], [13.4, 0.6], [2.4, 6.0], [5.8, 8.6], [9.4, 5.9], [12.2, 8.5], [14.3, 6.2]]; // marks on the water, in field units
const DRUM = [8, 4.5, 0.6]; // the drum: its middle and its radius, in field units (the field is 16 by 9)
const LANE = [1.7, 7.3]; // the middle of each boat's lane

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides ?? P.map((_, i) => i % 2);
  const seat = (id) => P.findIndex((p) => p.id === id);
  const away = (who) => P[who].away;
  const crews = [0, 1].map((side) => membersOf(sides, side));
  // A crew of four or more sits two abreast. Every piece has the same size; the longest boat sets it.
  const two = (crew) => crew.length > 3, colsOf = (crew) => Math.ceil(crew.length / (two(crew) ? 2 : 1));
  const r = Math.min(crews.some(two) ? 0.42 : 0.5, Math.max(0.3, 6.2 / (Math.max(...crews.map(colsOf)) * 3.05 + 2.35)));
  const lenOf = (crew) => (colsOf(crew) * 3.05 + 2.35) * r;
  const X0 = 0.3 + Math.max(...crews.map(lenOf)), X1 = 15.1; // where a bow starts, and the line
  let s = null, lead = -1, won = null; // lead: the side in front, or -1; won: the side that took the round, -1 when shared

  const run = rounds(ctx, {
    label: 'The river with the two boats, and the drum between them. The line above it says what is happening.',
    rounds: QUICK ? 1 : 3,
    go: 'Row! Tap on every drum beat.',
    view: (id) => { const who = seat(id); return { side: sides[who], mates: matesOf(P, sides, who), won }; },
    begin() { s = T.newRound(sides, QUICK); lead = -1; won = null; },
    step() {
      const { beat, over } = T.step(s, STEP);
      if (beat) ctx.sound.play('tick');
      if (!over) {
        const gap = (s.boats[0].x - s.boats[1].x) / s.course, far = Math.abs(gap); // the line changes only when a boat is clearly in front
        const now = far < 0.01 ? -1 : far > 0.04 ? (gap > 0 ? 0 : 1) : lead;
        if (now !== lead) { lead = now; run.say.textContent = lead < 0 ? 'The boats are level.' : `The ${TEAMS[lead]} is in front.`; }
        return null;
      }
      const order = T.order(s);
      won = order.length > 1 ? sides[order[0][0]] : -1;
      return order.map((group) => group.map((who) => P[who].id));
    },
    draw(g, w, hgt, phase) {
      if (!s) return;
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, px = (x) => box.x + x * u, py = (y) => box.y + y * u;
      const thin = Math.max(1.5, u * 0.05);
      g.lineCap = 'round';
      g.strokeStyle = CHALK; g.lineWidth = Math.max(2, u * 0.04); // chalk on the felt: the start line and the water
      g.beginPath();
      g.moveTo(px(X0), py(0.2)); g.lineTo(px(X0), py(8.8));
      for (const [x, y] of WAVES) { g.moveTo(px(x - 0.3), py(y)); g.quadraticCurveTo(px(x - 0.15), py(y - 0.14), px(x), py(y)); g.quadraticCurveTo(px(x + 0.15), py(y + 0.14), px(x + 0.3), py(y)); }
      g.stroke();
      for (let k = 0; k < 44; k++) for (let c = 0; c < 2; c++) { g.fillStyle = (k + c) % 2 ? INK : CREAM; g.fillRect(px(X1 + c * 0.2), py(0.1 + k * 0.2), u * 0.2 + 1, u * 0.2 + 1); } // the line: cream and ink squares

      // The drum. The ring closes on it with every beat, and the skin flashes on the beat.
      const [dx, dy, dr] = DRUM, since = s.t - s.last, close = since === Infinity ? s.t / s.next : since / (s.next - s.last);
      g.strokeStyle = HOT; g.lineWidth = u * 0.09;
      g.beginPath(); g.arc(px(dx), py(dy), (dr + 0.04 + (1 - close) * 0.56) * u, 0, Math.PI * 2); g.stroke();
      g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = thin;
      g.beginPath(); g.arc(px(dx), py(dy), dr * u, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = since < 0.1 ? HOT : CREAM;
      g.beginPath(); g.arc(px(dx), py(dy), dr * 0.76 * u, 0, Math.PI * 2); g.fill(); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (phase === 'play' && s.limit - s.t < 10) { g.fillStyle = INK; g.font = `${u * 0.55}px ${FONT}`; g.fillText(String(Math.ceil(s.limit - s.t)), px(dx), py(dy + 0.03)); } // the last seconds, counted down on the skin

      crews.forEach((crew, side) => {
        const boat = s.boats[side], cy = LANE[side], wide = two(crew), hw = (wide ? 3.1 : 1.6) * r;
        const bow = X0 + ((X1 - X0) * boat.x) / s.course, stern = bow - lenOf(crew);
        g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = thin; // the hull: a long plank with a pointed bow
        g.beginPath();
        g.moveTo(px(stern), py(cy - hw * 0.5)); g.lineTo(px(stern + r * 0.7), py(cy - hw)); g.lineTo(px(bow - r * 3), py(cy - hw));
        g.quadraticCurveTo(px(bow - r * 0.8), py(cy - hw), px(bow), py(cy));
        g.quadraticCurveTo(px(bow - r * 0.8), py(cy + hw), px(bow - r * 3), py(cy + hw));
        g.lineTo(px(stern + r * 0.7), py(cy + hw)); g.lineTo(px(stern), py(cy + hw * 0.5));
        g.closePath(); g.fill(); g.stroke();
        crew.forEach((who, j) => {
          const p = s.rowers[who], way = j % 2 ? 1 : -1; // the oars go out in turn, up and down the screen
          const x = bow - r * 3.2 - Math.floor(j / (wide ? 2 : 1)) * r * 3.05, y = cy + (wide ? way * r * 1.55 : 0);
          const age = s.t - p.at, pull = age < 0.36 ? Math.sin((age / 0.36) * Math.PI * 2) * r * 0.7 : 0; // a stroke: the blade goes forward, then back
          const tx = x + pull, ty = y + way * r * 2.5;
          g.strokeStyle = WOOD; g.lineWidth = Math.max(2, u * r * 0.24);
          g.beginPath(); g.moveTo(px(x), py(y)); g.lineTo(px(tx), py(ty)); g.stroke();
          if (!p.good && age < 0.45) { // a tap off the beat: drops fly from the blade
            g.fillStyle = CREAM;
            for (const [ax, ay] of [[-0.55, -0.1], [0, 0.45], [0.55, -0.1]]) { g.beginPath(); g.arc(px(tx + ax * r), py(ty + way * ay * r), r * 0.15 * u, 0, Math.PI * 2); g.fill(); }
          }
          drawBand(g, side, px(x), py(y), r * u, away(who) ? 0.5 : 1);
          drawToken(g, P[who], px(x), py(y), r * u, away(who) ? 0.5 : 1);
        });
        if (crew.length > 1 && s.t - boat.all < 0.5) { // the whole crew hit the beat: the words stand beside the drum, on the boat's own side of it
          g.font = `${u * 0.42}px ${FONT}`; g.lineWidth = Math.max(3, u * 0.07); g.strokeStyle = INK; g.fillStyle = CREAM;
          const words = `${SHORT[side]}: all together!`, ty = dy + (side ? 0.62 : -0.62);
          g.strokeText(words, px(3.7), py(ty)); g.fillText(words, px(3.7), py(ty));
        }
      });
    },
  });

  ctx.onInput((id, msg) => {
    if (!s || !msg || typeof msg !== 'object' || msg.a !== 1 || run.phase !== 'play') return;
    if (T.row(s, seat(id), away) === 'splash') run.tell(id, { buzz: 60 }); // the phone shakes: that tap was off the beat
  });

  return { sync: run.sync, stop: run.stop };
}
