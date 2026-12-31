// Rock Paper Scissors on the TV: a seat for every player. A chit lies face down once a player has picked; when
// the time is up every chit is turned over, and you score a point for every player whose hand you beat.
import { h, token, countdown, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { chit } from './art.js';
import * as R from './rules.js';

const READY_MS = QUICK ? 300 : 2000; // before the first round, so that every phone has its buttons
const PICK_MS = QUICK ? 3000 : 8000; // time to pick
const LAST_MS = 1000; // everyone has picked: this long is left to change your mind
const SHOW_MS = QUICK ? 1200 : 3500; // how long the picks stay up

export default function start(ctx) {
  const P = ctx.players;
  const s = R.newGame(P.length, QUICK ? 2 : R.ROUNDS);
  const top1 = P.map(() => 0), lostTo = P.map(() => 0); // for the results: best round, and hands that beat you
  let phase = 'ready', deadline = 0, timer = 0, note = 'Get ready. You pick on your phone, in secret.';
  const count = h('p', { class: 'tag' });
  const clock = countdown((left) => { if (phase === 'pick' && left > 0 && left <= 3) ctx.sound.play('tick'); });
  const say = h('p', { class: 'status rps-say', role: 'status' });
  // One row for four players or fewer, two rows for more.
  const seats = h('div', { class: `rps-seats${P.length <= 4 ? ' few' : P.length > 8 ? ' many' : ''}`, style: `--cols:${P.length <= 4 ? P.length : Math.ceil(P.length / 2)}` });
  ctx.root.append(h('div', { class: 'rps' }, h('div', { class: 'game-head' }, h('div', {}, count, say), clock.el), seats));

  // ---------- what each phone is told ----------

  // Your own pick only. The others' picks never go to a phone: the TV shows them.
  function viewOf(i) {
    const res = s.result;
    return {
      phase, round: s.round, rounds: s.rounds, score: s.scores[i], ms: phase === 'pick' ? Math.max(0, deadline - Date.now()) : 0,
      pick: (res ? res.picks : s.picks)?.[i] ?? null, won: res ? res.won[i] : null, lost: res ? res.lost[i] : null,
    };
  }
  const tell = (i) => ctx.send(P[i].id, viewOf(i));
  const tellAll = () => P.forEach((p, i) => tell(i));

  // ---------- drawing ----------

  function paint() {
    const res = s.result, best = res ? Math.max(...res.won) : 0;
    count.textContent = s.round ? `Round ${s.round} of ${s.rounds}` : `${s.rounds} rounds`;
    say.textContent = note;
    seats.replaceChildren(...P.map((p, i) => {
      const hand = res ? res.picks[i] : null, picked = s.picks?.[i] != null;
      return h('div', { class: ['rps-seat', p.away && 'away', best > 0 && res.won[i] === best && 'best'].filter(Boolean).join(' ') },
        hand != null ? chit(hand) : h('span', { class: `rps-chit ${picked ? 'back' : 'none'}`, 'aria-hidden': 'true' }),
        h('p', { class: 'word' }, !res ? (picked ? 'Picked' : p.away ? 'Away' : '') : hand == null ? 'No pick' : [R.HANDS[hand], h('b', { text: `+${res.won[i]}` })]),
        h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name })),
        h('p', { class: 'pts', text: `${s.scores[i]} ${s.scores[i] === 1 ? 'point' : 'points'}` }));
    }));
  }

  // ---------- the rounds ----------

  function next() {
    if (s.over) {
      return ctx.end(rankBy(P.map((p, i) => [p.id, s.scores[i]])),
        statsFor(P, (p, i) => ({ Points: s.scores[i], 'Best round': top1[i], 'Beaten by': lostTo[i] })));
    }
    R.begin(s);
    phase = 'pick';
    deadline = Date.now() + PICK_MS;
    clock.set(PICK_MS);
    note = `Pick rock, paper or scissors on your phone. You have ${PICK_MS / 1000} seconds.`;
    ctx.sound.play('start');
    paint();
    tellAll();
    timer = setTimeout(reveal, PICK_MS);
  }

  function reveal() {
    clearTimeout(timer);
    clock.set(0);
    const res = R.reveal(s), best = Math.max(...res.won);
    res.won.forEach((n, i) => { top1[i] = Math.max(top1[i], n); lostTo[i] += res.lost[i]; });
    phase = 'reveal';
    // Everyone who picked the same hand scores the same, so the best of the round is a hand, not a player.
    const top = R.HANDS.filter((_, hand) => best > 0 && res.picks.some((p, i) => p === hand && res.won[i] === best));
    const text = R.countText(res.counts);
    const most = top.length > 2 ? `Every hand scores ${best}.` : `${top.join(' and ')} ${top.length > 1 ? 'score' : 'scores'} most: +${best}.`;
    note = !text ? 'Nobody picked.' : `${text}. ${best ? most : 'Nobody beats anybody.'}`;
    ctx.sound.play(best ? 'win' : 'out');
    paint();
    tellAll();
    timer = setTimeout(next, SHOW_MS);
  }

  // ---------- input from the phones (untrusted: the rules check it) ----------

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (phase !== 'pick' || who < 0 || !msg || typeof msg !== 'object' || !R.pick(s, who, msg.pick)) return;
    paint();
    // Everyone has picked (a player who is away is not waited for): the clock is cut to one second.
    if (deadline - Date.now() > LAST_MS && P.every((p, i) => s.picks[i] != null || p.away)) {
      clearTimeout(timer);
      deadline = Date.now() + LAST_MS;
      clock.set(LAST_MS);
      timer = setTimeout(reveal, LAST_MS);
      tellAll(); // every phone's clock follows
    } else tell(who);
  });

  paint();
  timer = setTimeout(next, READY_MS);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) tell(i); },
    stop() { clearTimeout(timer); clock.stop(); },
  };
}
