// Raja Mantri Chor Sipahi on the TV: four paper chits, dealt in secret. The Raja and the Mantri are named, and
// the Mantri must say which of the other two is the Chor. Six rounds; the totals rank the game.
import { h, token, rosterRow, countdown, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import * as R from './rules.js';
import { chit } from './phone.js'; // a chit looks the same on both screens

export default function start(ctx) {
  const P = ctx.players, name = (id) => P.find((p) => p.id === id)?.name ?? 'Someone';
  const tune = QUICK ? R.QUICK_TUNE : R.TUNE;
  const s = R.newGame(P.map((p) => p.id), performance.now(), Math.random, tune);
  const rajas = new Map(), found = new Map(); // player id -> times Raja, times the Chor was found as Mantri
  const add = (map, id) => map.set(id, (map.get(id) ?? 0) + 1);

  const count = h('p', { class: 'tag' });
  const clock = countdown((left) => { if (s.phase === 'guess' && left > 0 && left <= 5) ctx.sound.play('tick'); });
  const seats = h('ul', { class: 'rmc-seats' });
  const say = h('p', { class: 'status', role: 'status' });
  const list = h('ol', { class: 'roster' });
  ctx.root.append(h('div', { class: 'rmc' },
    h('section', {},
      h('div', { class: 'game-head' }, h('div', {}, count, h('p', { class: 'fine', text: `Four chits: ${R.LEGEND}` })), clock.el), // the English words stand here, first on the screen
      seats, say),
    h('section', {}, h('h2', { text: 'Totals' }), list)));

  // ---------- what each phone is told ----------

  // While the Mantri is looking, a phone knows its own chit and the two names the TV shows. Nothing else.
  function viewOf(id) {
    const role = s.roles.get(id);
    const v = { phase: s.phase, round: s.round, of: tune.rounds, role, mantri: R.holder(s, 'mantri'), total: s.totals.get(id) };
    if (s.phase === 'guess') {
      v.ms = Math.max(0, s.at - performance.now());
      if (role === 'mantri') v.suspects = R.suspects(s);
    } else Object.assign(v, { pick: s.pick, right: s.right, chor: R.holder(s, 'chor'), gain: s.gains.get(id) });
    return v;
  }

  // ---------- drawing ----------

  function update() {
    const shown = s.phase !== 'guess';
    const [raja, mantri, chor] = ['raja', 'mantri', 'chor'].map((role) => R.holder(s, role));
    count.textContent = `Round ${s.round} of ${tune.rounds}`;
    seats.replaceChildren(...P.map((p) => h('li', { class: `rmc-seat${shown && p.id === chor ? ' chor' : ''}${p.away ? ' away' : ''}` },
      h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name })),
      chit(shown || p.id === raja || p.id === mantri ? s.roles.get(p.id) : null),
      h('p', { class: 'rmc-gain', text: shown ? `+${s.gains.get(p.id)}` : '' }),
      h('p', { class: 'tag', text: shown ? (p.id === s.pick ? 'The Mantri\'s pick' : '') : p.id === mantri ? 'Finding the Chor' : '' }))));
    say.textContent = !shown ? `${name(raja)} is the Raja. ${name(mantri)} is the Mantri. ${name(mantri)}, find the Chor on your phone. You have ${tune.ms / 1000} seconds.`
      : s.right ? `${name(mantri)} picked ${name(chor)}. Right! ${name(chor)} is the Chor and gets nothing.`
      : `${s.pick ? `${name(mantri)} picked ${name(s.pick)}. Wrong!` : 'Time is up.'} ${name(chor)} is the Chor and takes the Mantri's 800.`;
    clock.set(shown ? 0 : s.at - performance.now());
    const rows = [...P].sort((a, b) => s.totals.get(b.id) - s.totals.get(a.id));
    list.replaceChildren(...rows.map((p) => rosterRow(p, { now: !shown && p.id === mantri, tag: shown ? `+${s.gains.get(p.id)}` : '', pts: s.totals.get(p.id) })));
    for (const p of P) ctx.send(p.id, viewOf(p.id));
  }

  // ---------- the rounds ----------

  function news(what) {
    if (what === 'show') {
      add(rajas, R.holder(s, 'raja'));
      if (s.right) add(found, R.holder(s, 'mantri'));
    }
    ctx.sound.play(what === 'guess' ? 'start' : s.right ? 'win' : 'out');
    update();
  }

  function pump() {
    const what = R.tick(s, performance.now());
    if (what === 'over') {
      ctx.end(rankBy(s.totals), statsFor(P, (p) => ({ Points: s.totals.get(p.id), 'Times Raja': rajas.get(p.id) ?? 0, 'Chor found': found.get(p.id) ?? 0 })));
    }
    else if (what) news(what);
  }
  const timer = setInterval(pump, 100);

  // ---------- input from the phones (untrusted: the rules check everything) ----------

  ctx.onInput((id, msg) => {
    if (!msg || typeof msg !== 'object') return;
    pump(); // the clock first: an answer after the time is up does not count
    if (R.guess(s, id, msg.pick, performance.now())) news('show');
  });

  update();
  return {
    sync(id) { if (s.totals.has(id)) ctx.send(id, viewOf(id)); },
    stop() { clearInterval(timer); clock.stop(); },
  };
}
