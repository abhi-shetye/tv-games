// Five Dice on the TV: the score sheet, one column for every player, and the clock of the round.
// Everyone rolls their own dice on their phone at the same time. The TV rolls every die; a phone only asks.
import { h, token, countdown, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import * as F from './rules.js';

const CLOCK_MS = QUICK ? 4000 : F.CLOCK_MS;
const SHOW_MS = QUICK ? 300 : 2000; // a look at the sheet between rounds
const END_MS = QUICK ? 800 : 3000;

export default function start(ctx) {
  const P = ctx.players;
  const s = F.newGame(P.length, QUICK ? 2 : F.ROUNDS);
  let phase = 'play', deadline = 0, timer = 0, line = '';

  const say = h('p', { class: 'status', role: 'status' });
  const clock = countdown((left) => { if (phase === 'play' && left > 0 && left <= 3) ctx.sound.play('tick'); });
  const sheet = h('table', {});
  ctx.root.append(h('div', { class: 'fd' }, h('div', { class: 'game-head' }, say, clock.el), h('div', { class: 'fd-sheet', style: `--n:${P.length}` }, sheet)));

  const totals = () => P.map((p, i) => F.total(s, i));
  const chosen = () => s.hands.filter((hand) => hand.done).length;

  function viewOf(i) {
    const hand = s.hands[i], playing = phase === 'play' && !hand.done;
    return {
      phase, round: s.round, rounds: s.rounds, ms: playing ? Math.max(0, deadline - Date.now()) : 0,
      dice: hand.dice, keep: hand.keep, rolls: hand.rolls, done: hand.done, got: hand.done ? s.sheets[i][hand.done] : null,
      opts: !playing ? [] : hand.rolls ? F.options(s, i) : F.open(s, i).map((id) => [id, null]), total: F.total(s, i), line,
    };
  }
  const tell = (i) => ctx.send(P[i].id, viewOf(i));

  // The sheet is a real table: a column for every player, a row for every box, the totals at the foot.
  function draw() {
    const sums = totals(), top = Math.max(...sums);
    sheet.replaceChildren(
      h('caption', { class: 'vh', text: 'The score sheet' }),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'corner', text: `Round ${s.round} of ${s.rounds}` }),
        P.map((p) => h('th', { scope: 'col', class: p.away ? 'away' : null }, token(p.token, p.name), h('span', { class: 'name', text: p.name }), p.away && h('span', { class: 'vh', text: ', away' }))))),
      h('tbody', {}, F.BOXES.map(([id, name], row) => h('tr', { class: row === 6 ? 'lower' : null }, h('th', { scope: 'row', text: name }),
        P.map((p, i) => {
          const points = s.sheets[i][id], fresh = s.hands[i].done === id; // a ring round a box filled in this round
          return h('td', { class: fresh ? 'new' : null }, points == null ? '' : String(points), fresh && h('span', { class: 'vh', text: ', this round' }));
        })))),
      h('tfoot', {}, h('tr', {}, h('th', { scope: 'row', text: 'Total' }),
        sums.map((n) => h('td', { class: top > 0 && n === top ? 'lead' : null }, String(n), top > 0 && n === top && h('span', { class: 'vh', text: ', in the lead' }))))));
  }

  function update(text) {
    line = text;
    say.textContent = text;
    draw();
    P.forEach((p, i) => tell(i));
  }

  function begin() {
    phase = 'play';
    deadline = Date.now() + CLOCK_MS;
    clock.set(CLOCK_MS);
    ctx.sound.play('start');
    update(`Round ${s.round} of ${s.rounds}. Three rolls, then choose a box. You have ${CLOCK_MS / 1000} seconds.`);
    timer = setTimeout(close, CLOCK_MS);
  }

  // The round ends: at once when everyone has chosen, or when the clock runs out.
  function close() {
    clearTimeout(timer);
    F.finish(s); // whoever has not chosen gets their best open box
    clock.set(0);
    const last = s.round >= s.rounds, sums = totals(), top = Math.max(...sums);
    const best = P.filter((p, i) => sums[i] === top).map((p) => p.name);
    const names = best.length > 3 ? `${best.length} players` : best.join(' and ');
    phase = last ? 'over' : 'show';
    if (last) ctx.sound.play('win');
    update(last ? `${names} ${best.length > 1 ? 'win' : 'wins'} with ${top}.` : `Round ${s.round} is done. ${names} ${best.length > 1 ? 'lead' : 'leads'} with ${top}.`);
    timer = setTimeout(() => {
      if (last) {
        return ctx.end(rankBy(P.map((p, i) => [p.id, sums[i]])), statsFor(P, (p, i) => {
          const boxes = Object.values(s.sheets[i]);
          return { Total: sums[i], 'Best box': Math.max(...boxes), 'Zero boxes': boxes.filter((n) => !n).length };
        }));
      }
      F.nextRound(s);
      begin();
    }, last ? END_MS : SHOW_MS);
  }

  // Untrusted: the rules check every roll, keep and box. Only the phone that asked gets a new view for its dice.
  ctx.onInput((id, msg) => {
    const i = P.findIndex((p) => p.id === id);
    if (i < 0 || phase !== 'play' || !msg || typeof msg !== 'object') return;
    if (msg.roll === 1) { if (F.roll(s, i)) tell(i); return; }
    if (msg.keep !== undefined) { if (F.keep(s, i, msg.keep)) tell(i); return; }
    if (F.choose(s, i, msg.box) == null) return;
    ctx.sound.play('pickup');
    if (P.every((p, k) => s.hands[k].done || p.away)) return close(); // nobody left to wait for
    update(`Round ${s.round} of ${s.rounds}. ${chosen()} of ${P.length} have chosen a box.`);
  });

  begin();
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) tell(i); },
    stop() { clearTimeout(timer); clock.stop(); },
  };
}
