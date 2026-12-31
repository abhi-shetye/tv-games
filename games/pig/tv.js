// Pig on the TV: the die, the turn total in very large print and everyone's score. Players roll and bank on their phones.
import { h, token, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import { die } from '../../kit/die.js';
import * as G from './rules.js';

const END_MS = QUICK ? 1000 : 3000; // how long the winning roll stays up

export default function start(ctx) {
  const P = ctx.players;
  const s = G.newGame(P.length, QUICK ? 15 : G.GOAL);
  let face = 0, line = '', timer = 0;
  const best = Array(P.length).fill(0), ones = Array(P.length).fill(0); // biggest turn kept, turns lost to a 1

  const who = h('p', { class: 'pg-who' });
  const dieBox = h('div', { class: 'pg-die' });
  const total = h('p', { class: 'pg-total' });
  const table = h('div', { class: 'pg-table' }, who, h('div', { class: 'pg-row' }, dieBox, h('div', {}, total, h('p', { class: 'tag', text: 'Turn total' }))));
  const ui = tvTable(ctx, 'pg', table, `A 1 loses the turn total. Bank to keep it. The first to ${s.goal} wins.`);

  const cur = () => P[s.turn];
  const over = () => s.winner != null;
  const share = (n) => `width:${Math.min(100, (n / s.goal) * 100)}%`;
  const viewOf = (i) => ({ turn: over() ? null : cur().id, total: s.total, face, line, score: s.scores[i], goal: s.goal, over: over() });

  function update(text) {
    line = text;
    ui.say.textContent = text;
    const lead = over() ? P[s.winner] : cur();
    who.replaceChildren(token(lead.token, lead.name), h('span', { text: over() ? `${lead.name} wins` : `${lead.name}'s turn` }));
    dieBox.className = `pg-die${face === 1 ? ' bust' : ''}`; // the 1 that ended a turn stays up, ringed, until the next roll
    dieBox.replaceChildren(die(face));
    total.textContent = String(s.total);
    ui.list.replaceChildren(...P.map((p, i) => {
      const now = !over() && i === s.turn;
      const row = rosterRow(p, { now, tag: now ? 'Turn' : '', pts: s.scores[i] });
      // A bar under the name: cream for what is banked, pale felt for what this turn could still lose.
      // It is decoration: the number at the end of the row says the score.
      row.querySelector('.name').append(h('span', { class: 'pg-bar', 'aria-hidden': 'true' }, h('i', { style: share(s.scores[i]) }), now && h('i', { class: 'risk', style: share(s.total) })));
      return row;
    }));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // The die is rolled here, never on a phone.
  ctx.onInput((id, msg) => {
    const i = P.findIndex((p) => p.id === id);
    if (i < 0 || !msg || typeof msg !== 'object') return;
    const name = P[i].name;
    if (msg.roll === 1) {
      const before = s.scores[i], res = G.roll(s, i);
      if (!res) return;
      face = res.face;
      if (res.won) {
        ctx.sound.play('win');
        best[i] = Math.max(best[i], s.scores[i] - before);
        update(`${name} rolled a ${face} and reaches ${s.scores[i]}. ${name} wins.`);
        timer = setTimeout(() => ctx.end(rankBy(P.map((p, k) => [p.id, s.scores[k]])),
          statsFor(P, (p, k) => ({ Points: s.scores[k], 'Best bank': best[k], 'Ones rolled': ones[k] }))), END_MS);
      } else if (res.bust) {
        ones[i]++;
        ctx.sound.play('out');
        update(`${name} rolled a 1 and ${res.lost ? `loses ${res.lost}` : 'the turn is gone'}. ${cur().name}'s turn.`);
      } else {
        ctx.sound.play('tick');
        update(`${name} rolled a ${face}. The turn total is ${s.total}.`);
      }
    } else if (msg.bank === 1) {
      const res = G.bank(s, i);
      if (!res) return;
      face = 0;
      best[i] = Math.max(best[i], res.banked);
      ctx.sound.play('pickup');
      update(`${name} banks ${res.banked} and has ${s.scores[i]}. ${cur().name}'s turn.`);
    }
  });

  update(`${cur().name}'s turn to roll the die.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      if (over()) return;
      const name = cur().name;
      G.pass(s);
      face = 0;
      update(`${name}'s turn was skipped. ${cur().name}'s turn.`);
    },
    stop() { clearTimeout(timer); },
  };
}
