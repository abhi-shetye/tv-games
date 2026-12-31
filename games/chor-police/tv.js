// Chor Police on the TV: the field from above with the robbers' hideout at one end, the jail in the middle and
// the bank in its yard at the other end. Two halves: the Cream team robs first and the Red team is the police, then they
// swap. The stick runs and the button is a short dash. The team with more loot wins.
import { QUICK } from '../../kit/pieces.js';
import { rounds, STEP, CREAM, INK, PRINT, VERMILION, HOT } from '../../kit/stage.js';
import { TEAMS, matesOf } from '../../kit/teams.js';
import * as C from './rules.js';
import { layout, chalk, teamStroke, block, clock, scoreLine, piece, TINT } from '../flag-dash/floor.js';

// A bag of loot, r pixels across its middle: the one thing on the field in the accent (fill: the accent for that ground).
function bag(g, x, y, r, fill) {
  g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * 0.16); g.lineJoin = 'round';
  g.beginPath(); g.rect(x - r * 0.3, y - r * 1.45, r * 0.6, r * 0.6); g.fill(); g.stroke(); // the tied neck
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
}

export default function start(ctx) {
  const P = ctx.players, sides = ctx.sides;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const told = new Map(); // what each phone was last told, so a phone hears only of a change
  let s = null;
  const note = (who) => `${s.part}${s.wait > 0}${s.men[who].jailed}${s.men[who].bag}${s.loot}`;
  const roles = () => `The ${TEAMS[s.part]} robs and the ${TEAMS[1 - s.part]} is the police.`;

  const run = rounds(ctx, {
    label: 'The field from above: the robbers\' hideout at one end, the jail in the middle, the bank in its yard at the other end, and the players. The police wear caps. The line above it says what is happening.',
    rounds: 1,
    go: 'Go! Robbers, bring bags home from the bank. Police, tag them.',
    out: (id) => s.men[seat(id)].jailed,
    tally: (id) => { const n = s.loot[sides[seat(id)]]; return `${n} ${n === 1 ? 'bag' : 'bags'}`; },
    stats: (p) => ({ Loot: s.men[seat(p.id)].bags, Catches: s.men[seat(p.id)].catches }),
    view: (id) => { const who = seat(id); return { side: sides[who], mates: matesOf(P, sides, who), score: s.loot, robber: C.isRobber(s, who), jailed: s.men[who].jailed, bag: s.men[who].bag, rest: s.wait > 0 }; },
    begin() {
      s = C.newMatch(sides, QUICK ? 4 : C.HALF, QUICK ? 1 : C.REST);
      queueMicrotask(() => { run.say.textContent = `Get ready. ${roles()}`; }); // after rounds() has said "Get ready."
    },
    step() {
      P.forEach((p, who) => { if (p.away) C.stick(s, who, 0, 0); }); // a phone that dropped out stands still
      const rested = s.wait > 0, e = C.step(s, STEP);
      if (rested && !(s.wait > 0)) { run.say.textContent = 'Go! Second half.'; ctx.sound.play('start'); }
      if (e.took.length) ctx.sound.play('pickup');
      for (const who of e.home) { run.say.textContent = `${P[who].name} brings a bag home. ${TEAMS[0]} ${s.loot[0]}, ${TEAMS[1]} ${s.loot[1]}.`; ctx.sound.play('burst'); }
      for (const [who, by] of e.caught) { run.say.textContent = `${P[by].name} caught ${P[who].name}.`; ctx.sound.play('out'); }
      if (e.freed >= 0) { run.say.textContent = `${P[e.freed].name} lets everyone out of jail.`; ctx.sound.play('bump'); }
      if (e.half && !s.done) { run.say.textContent = `${e.caught.length ? 'Every robber is in jail. ' : ''}Half time. Now ${roles().replace('The', 'the')}`; ctx.sound.play('tick'); }
      if (e.home.length || e.caught.length || e.freed >= 0 || e.half) run.paintHud();
      P.forEach((p, who) => {
        if (told.get(p.id) === note(who)) return;
        told.set(p.id, note(who));
        run.tell(p.id, e.caught.some(([hit]) => hit === who) ? { buzz: 200 } : undefined);
      });
      return s.done ? C.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const L = layout(w, hgt), { u, X, Y } = L, bank = C.bankOf(s), [jx, jy, jx1, jy1] = C.JAIL, [yx, yy, yx1, yy1] = C.yardOf(s);
      const edge = s.part ? C.W - C.HIDE : C.HIDE, open = s.part ? yx1 : yx, end = s.part ? yx : yx1; // the hideout's edge; the yard's side toward the field, and its side at the end of the field
      chalk(g, L);
      g.fillStyle = TINT; // the robbers' safe floor, the hideout and the bank's yard, with its edges in the robbers' own line: no police past them
      g.fillRect(X(s.part ? edge : 0), Y(0), C.HIDE * u, C.H * u);
      g.fillRect(X(yx), Y(yy), (yx1 - yx) * u, (yy1 - yy) * u);
      g.beginPath(); g.moveTo(X(edge), Y(0)); g.lineTo(X(edge), Y(C.H));
      g.moveTo(X(end), Y(yy)); g.lineTo(X(open), Y(yy)); g.lineTo(X(open), Y(yy1)); g.lineTo(X(end), Y(yy1));
      teamStroke(g, u, s.part);
      block(g, L, bank, CREAM); // the bank: a front with a roof and three pillars, and a bag at its door
      const bx = X((bank[0] + bank[2]) / 2), by = Y(bank[1]);
      g.fillStyle = INK;
      g.beginPath(); g.moveTo(bx - u * 0.62, by + u * 0.75); g.lineTo(bx, by + u * 0.25); g.lineTo(bx + u * 0.62, by + u * 0.75); g.closePath(); g.fill();
      for (const k of [-1, 0, 1]) g.fillRect(bx + k * u * 0.42 - u * 0.07, by + u * 0.9, u * 0.14, u * 0.75);
      bag(g, bx, by + u * 2.05, u * 0.2, VERMILION);
      block(g, L, C.JAIL, PRINT);
      s.men.forEach((b, who) => {
        const r = piece(g, L, P[who], b.jailed ? { ...b, r: b.r * 0.75 } : b, P[who].away ? 0.45 : 1), x = X(b.x), y = Y(b.y);
        if (!C.isRobber(s, who)) { // a police cap: ink, with a peak
          g.fillStyle = INK;
          g.beginPath(); g.moveTo(x - r * 0.75, y - r * 0.7); g.lineTo(x - r * 0.55, y - r * 1.3); g.lineTo(x + r * 0.55, y - r * 1.3); g.lineTo(x + r * 0.75, y - r * 0.7); g.closePath(); g.fill();
          g.fillRect(x - r * 1.05, y - r * 0.78, r * 2.1, r * 0.24);
        }
        if (b.bag) bag(g, x + r * 0.95, y - r * 0.75, r * 0.5, HOT);
      });
      g.strokeStyle = INK; g.lineWidth = Math.max(2, u * 0.08); // the bars of the jail, over whoever is in it
      g.beginPath();
      for (let k = 1; k < 6; k++) { g.moveTo(X(jx + ((jx1 - jx) * k) / 6), Y(jy)); g.lineTo(X(jx + ((jx1 - jx) * k) / 6), Y(jy1)); }
      g.stroke();
      scoreLine(g, L, s.loot, s.wait > 0 ? 'Half time' : clock(s.left));
    },
  });

  ctx.onInput((id, msg) => {
    const who = seat(id);
    if (who < 0 || !s || !msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.s)) C.stick(s, who, msg.s[0], msg.s[1]);
    if (msg.a && run.phase === 'play' && C.dash(s, who)) { ctx.sound.play('skid'); run.tell(id, { cool: C.DASH_WAIT }); }
  });

  return { sync: run.sync, stop: run.stop };
}
