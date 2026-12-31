// Brick Relay on the TV: the field from above with the pile of bricks in the middle and a tower site at each end.
// Two teams; the stick runs and the button is a short dash, which knocks a brick out of an enemy's hands.
// The first tower of 12 bricks wins. One match.
import { QUICK } from '../../kit/pieces.js';
import { rounds, STEP, CREAM, INK, WOOD, PRINT, VERMILION, HOT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as B from './rules.js';
import { layout, chalk, teamStroke, block, clock, scoreLine, piece } from '../flag-dash/floor.js';

// A brick with its middle at (x, y) pixels, w by h: the one thing on the field in the accent (fill: the accent for that ground).
function brick(g, x, y, w, h, fill) {
  g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, h * 0.14); g.lineJoin = 'round';
  g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.fill(); g.stroke();
}

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const told = new Map(); // what each phone was last told, so a phone hears only of a change
  let s = null;
  const note = (who) => `${s.men[who].brick}${s.stock[sides[who]] > 0}${s.tower}`;

  const run = rounds(ctx, {
    label: 'The field from above: the pile of bricks in the middle, a tower site at each end with the bricks laid so far, and the players. The line above it says what is happening.',
    rounds: 1,
    go: 'Go! Take a brick from the pile and lay it on your tower.',
    tally: (id) => { const n = s.tower[sides[seat(id)]]; return `${n} ${n === 1 ? 'brick' : 'bricks'}`; },
    stats: (p) => ({ Bricks: s.men[seat(p.id)].bricks, Knocks: s.men[seat(p.id)].knocks }),
    view: (id) => { const who = seat(id); return { side: sides[who], mates: matesOf(P, sides, who), score: s.tower, brick: s.men[who].brick, ready: s.stock[sides[who]] > 0 }; },
    begin() { s = B.newMatch(sides, QUICK ? 2 : B.GOAL, QUICK ? 8 : B.TIME, QUICK ? 1 : B.SUPPLY); },
    step() {
      P.forEach((p, who) => { if (p.away) B.stick(s, who, 0, 0); }); // a phone that dropped out stands still
      const e = B.step(s, STEP);
      if (e.took.length || e.picked.length) ctx.sound.play('pickup');
      for (const [who, by] of e.knocked) { run.say.textContent = `${P[by].name} knocks the brick out of ${P[who].name}'s hands.`; ctx.sound.play('bump'); }
      for (const who of e.laid) { run.say.textContent = `${P[who].name} lays a brick. ${TEAMS[0]} ${s.tower[0]}, ${TEAMS[1]} ${s.tower[1]}.`; ctx.sound.play('tick'); }
      if (e.laid.length) run.paintHud();
      P.forEach((p, who) => {
        if (told.get(p.id) === note(who)) return;
        told.set(p.id, note(who));
        run.tell(p.id, e.knocked.some(([hit]) => hit === who) ? { buzz: 150 } : undefined);
      });
      return B.over(s) ? B.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const L = layout(w, hgt), { u, X, Y } = L, [px0, py0, px1, py1] = B.PILE, cols = Math.min(3, s.goal), rows = Math.ceil(s.goal / cols);
      chalk(g, L);
      B.SITES.forEach(([x0, y0, x1, y1], side) => { // each site: a card in its team's own line, with a place for every brick; the tower grows from the bottom
        block(g, L, [x0, y0, x1, y1], CREAM);
        const cw = (x1 - x0 - 0.3) / cols, ch = (y1 - y0 - 0.3) / rows;
        for (let k = 0; k < s.goal; k++) {
          const x = X(x0 + 0.15 + (k % cols + 0.5) * cw), y = Y(y1 - 0.15 - (Math.floor(k / cols) + 0.5) * ch);
          if (k < s.tower[side]) brick(g, x, y, cw * u * 0.92, ch * u * 0.88, VERMILION);
          else { g.strokeStyle = PRINT; g.lineWidth = Math.max(1, u * 0.03); g.strokeRect(x - cw * u * 0.42, y - ch * u * 0.38, cw * u * 0.84, ch * u * 0.76); }
        }
        g.beginPath(); g.rect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u);
        teamStroke(g, u, side);
      });
      block(g, L, B.PILE, WOOD); // the pile: a pallet, with the bricks that are ready for each team on that team's side of it
      g.beginPath(); g.moveTo(X((px0 + px1) / 2), Y(py0)); g.lineTo(X((px0 + px1) / 2), Y(py1)); g.stroke();
      for (const side of [0, 1]) {
        for (let k = 0; k < s.stock[side]; k++) brick(g, X((px0 + px1) / 2 + (side ? 0.4 : -0.4)), Y((py0 + py1) / 2 + (k - (B.STOCK - 1) / 2) * 0.55), u * 0.56, u * 0.34, VERMILION);
        g.beginPath(); g.moveTo(X(side ? px1 : px0), Y(py0)); g.lineTo(X(side ? px1 : px0), Y(py1));
        teamStroke(g, u, side);
      }
      for (const b of s.loose) brick(g, X(b.x), Y(b.y), u * 0.56, u * 0.34, HOT);
      s.men.forEach((b, who) => {
        const r = piece(g, L, P[who], b, P[who].away ? 0.45 : 1);
        if (b.brick) brick(g, X(b.x) + r * 0.95, Y(b.y) - r * 0.95, r * 1.15, r * 0.7, HOT);
      });
      scoreLine(g, L, s.tower, clock(s.time - s.t));
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) B.stick(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && B.dash(s, who)) { ctx.sound.play('skid'); run.tell(id, { cool: B.DASH_WAIT }); }
  });

  return { sync: run.sync, stop: run.stop };
}
