// Sea Battle on the TV: both seas, with every shot and every sunk ship. Fleets stay hidden until they are hit.
import { h, rosterRow } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable, grid, square } from '../../kit/board.js';
import * as B from './rules.js';

export default function start(ctx) {
  const P = ctx.players;
  const s = B.newGame();
  const seas = P.map((p) => grid(B.SIZE, B.SIZE, `${p.name}'s sea`, { tv: true }));
  const both = h('div', { class: 'sb-seas' }, P.map((p, i) => h('figure', {}, h('figcaption', { text: `${p.name}'s sea` }), seas[i].el)));
  const ui = tvTable(ctx, 'sb', both, 'Each fleet has four ships, of 4, 3, 2 and 2 squares. A cross is a hit, a ring is a miss, a dark square is part of a sunk ship. Hit, and you shoot again. The number beside a name is the ships that player still has.');
  let note = '', last = [-1, -1], timer = 0;

  const viewOf = (i) => ({
    phase: s.phase, you: i, ready: s.ready, turn: s.over || s.phase !== 'play' ? null : s.turn, over: s.over,
    mine: B.sea(s, i, true), theirs: B.sea(s, 1 - i, s.over), last, note, left: [B.afloat(s, i), B.afloat(s, 1 - i)],
  });

  const hits = (i) => s.shots[i].filter((sq) => s.ships[1 - i].some((ship) => ship.includes(sq))).length;

  function update(text) {
    note = text;
    ui.say.textContent = text;
    P.forEach((p, i) => {
      const marks = B.sea(s, i, s.over);
      seas[i].paint((r, c) => ({ cls: [marks[r * 8 + c], last[i] === r * 8 + c ? 'last' : ''].join(' ').trim() || null }));
    });
    const playing = s.phase === 'play' && !s.over;
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, {
      now: playing && s.turn === i, pts: s.phase === 'place' ? '' : B.afloat(s, i),
      tag: s.phase === 'place' ? (s.ready[i] ? 'Ready' : 'Placing') : playing && s.turn === i ? 'Turn' : '',
    })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  const placing = () => `Place your ships on your phone, then press Ready. ${s.ready.some(Boolean) ? `Waiting for ${P[s.ready.indexOf(false)].name}.` : ''}`;

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object') return;
    if (msg.shuffle) { if (B.reshuffle(s, who)) ctx.send(id, viewOf(who)); return; }
    if (msg.ready) {
      if (!B.setReady(s, who)) return;
      if (s.phase === 'play') ctx.sound.play('start');
      return update(s.phase === 'play' ? `Both fleets are at sea. ${P[s.turn].name} shoots first.` : placing());
    }
    const res = B.fire(s, who, msg.at);
    if (!res) return;
    last[1 - who] = msg.at;
    const name = P[who].name, foe = P[1 - who].name, at = square(Math.floor(msg.at / 8), msg.at % 8);
    ctx.sound.play(res.sunk ? 'burst' : res.hit ? 'bump' : 'tick');
    if (s.over) {
      ctx.sound.play('win');
      update(`${name} sinks ${foe}'s last ship and wins.`);
      timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, s.winner === i ? 1 : 0])),
        statsFor(P, (p, i) => ({ Result: s.winner === i ? 'Won' : 'Lost', 'Ships left': B.afloat(s, i), Hits: `${hits(i)} of ${s.shots[i].length}` }))), 4500);
    } else if (res.hit) update(`${name} shoots at ${at}: ${res.sunk ? `a hit, and ${foe}'s ship of ${res.sunk} squares goes down` : 'a hit'}. ${name} shoots again.`);
    else update(`${name} shoots at ${at}: a miss. ${foe} shoots.`);
  });

  update(placing());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (s.phase === 'play' && !s.over) { B.pass(s); update(`${P[s.turn].name} shoots.`); } },
    stop() { clearTimeout(timer); },
  };
}
