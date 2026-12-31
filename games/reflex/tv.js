// Reflex on the TV: "Wait for it...", then the whole field turns vermilion and says TAP! The order in which the
// taps arrive ranks the round, and a tap before the signal comes last. Five rounds, with points for each.
import { h, token, rosterRow, places, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { loop } from '../../kit/stage.js';
import * as R from './rules.js';

export default function start(ctx) {
  const P = ctx.players, byId = new Map(P.map((p) => [p.id, p]));
  const tune = QUICK ? R.QUICK_TUNE : R.TUNE;
  const s = R.newGame(P.map((p) => p.id), performance.now(), tune);
  const many = P.length > 8 ? ' many' : '';
  const fastest = new Map(), falseStarts = new Map(); // player id -> quickest tap in ms, taps before the signal

  const count = h('p', { class: 'tag', text: `${tune.rounds} rounds` });
  const word = h('p', { class: 'rx-word', 'aria-hidden': 'true', text: 'Get ready' }); // the status line says the same
  const order = h('ol', { class: `rx-order${many}`, 'aria-label': 'The order of this round' });
  const field = h('div', { class: 'rx-field' }, word, order);
  const say = h('p', { class: 'status', role: 'status', text: 'Get ready. When the TV says TAP, tap your button. Tap too soon and you are last.' });
  const list = h('ol', { class: `roster${many}` });
  ctx.root.append(h('div', { class: 'rx' },
    h('section', {}, count, field, say),
    h('section', {}, h('h2', { text: 'Points' }), list)));

  const names = (ids) => { // "Asha", "Asha and Ben", "Asha, Ben and Dev"; a longer list is only counted
    const all = ids.map((id) => byId.get(id).name);
    return all.length > 3 ? `${all.length} players` : all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0];
  };
  const timeOf = (id) => (s.early.has(id) ? 'Too soon' : s.taps.has(id) ? `${s.taps.get(id)} ms` : '');

  // ---------- what each phone is told ----------

  // A phone never hears of the signal: it is given on the TV alone, at one moment for everyone.
  const tell = (id) => ctx.send(id, {
    phase: s.phase === 'go' ? 'wait' : s.phase, round: s.round, of: tune.rounds, n: P.length, pts: s.totals.get(id),
    early: s.early.has(id), ms: s.taps.get(id) ?? null, place: s.phase === 'show' ? R.placeOf(s, id) : null,
  });
  const tellAll = () => P.forEach((p) => tell(p.id));

  // ---------- drawing ----------

  function story() {
    if (s.phase === 'go') return 'Tap!';
    if (s.phase === 'wait') return `Round ${s.round} of ${tune.rounds}. Wait for it...${s.early.size ? ` ${names([...s.early])} tapped too soon.` : ''}`;
    if (!s.taps.size) return 'Nobody tapped in time.';
    const first = s.order[0];
    return `${names(first)} ${first.length > 1 ? 'were' : 'was'} fastest: ${s.taps.get(first[0])} ms.`;
  }

  function draw() {
    const show = s.phase === 'show';
    count.textContent = `Round ${s.round} of ${tune.rounds}`;
    field.classList.toggle('go', s.phase === 'go');
    word.textContent = s.phase === 'go' ? 'TAP!' : 'Wait for it...';
    word.hidden = show;
    let ahead = 0;
    order.replaceChildren(...(show ? s.order : []).flatMap((group) => {
      const place = s.early.has(group[0]) ? 'Last' : places(ahead); // the false starts: last, whatever the count
      ahead += group.length;
      return group.map((id) => h('li', {}, h('span', { class: 'place', text: place }), token(byId.get(id).token, byId.get(id).name),
        h('span', { class: 'name', text: byId.get(id).name }), h('span', { class: 'time', text: timeOf(id) || 'No tap' })));
    }));
    say.textContent = story();
    const rows = [...P].sort((a, b) => s.totals.get(b.id) - s.totals.get(a.id));
    list.replaceChildren(...rows.map((p) => rosterRow(p, { tag: show ? `+${s.gains.get(p.id)}` : timeOf(p.id), pts: s.totals.get(p.id) })));
  }

  // ---------- the rounds ----------

  function pump() {
    const what = R.tick(s, performance.now(), P.filter((p) => !p.away).map((p) => p.id));
    if (!what) return;
    if (what === 'over') {
      ctx.end(rankBy(s.totals), statsFor(P, (p) => ({
        Points: s.totals.get(p.id), Fastest: fastest.has(p.id) ? `${fastest.get(p.id)} ms` : '-', 'False starts': falseStarts.get(p.id) ?? 0,
      })));
      return;
    }
    if (what === 'show') {
      for (const [id, ms] of s.taps) fastest.set(id, Math.min(fastest.get(id) ?? Infinity, ms));
      for (const id of s.early) falseStarts.set(id, (falseStarts.get(id) ?? 0) + 1);
    }
    if (what === 'go') ctx.sound.play('start');
    if (what === 'show') ctx.sound.play(s.taps.size ? 'win' : 'out');
    draw();
    if (what !== 'go') tellAll();
  }

  // The clock is read at the start of a frame, so the signal is on screen in the frame it is given in, and the
  // taps are timed from that frame.
  const stop = loop(pump, () => {});

  // ---------- input from the phones (untrusted: the rules check everything) ----------

  ctx.onInput((id, msg) => {
    if (!msg || msg.tap !== 1) return;
    // No look at the clock first: a tap that comes in before the frame of the signal was tapped without seeing it.
    const what = R.tap(s, id, performance.now());
    if (!what) return;
    if (what === 'early') ctx.sound.play('bump');
    draw();
    tell(id);
    pump(); // that may have been the last tap the round was waiting for
  });

  list.replaceChildren(...P.map((p) => rosterRow(p, { pts: 0 })));
  return {
    sync(id) { if (s.totals.has(id)) tell(id); },
    stop,
  };
}
