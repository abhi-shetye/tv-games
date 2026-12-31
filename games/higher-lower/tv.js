// Higher or Lower on the TV: the card to beat, and the next card face down beside it until every guess is in.
import { h, patch, rosterRow, countdown, QUICK } from '../../kit/pieces.js';
import { face, back } from '../../kit/cards.js';
import { rankBy, statsFor, rankOf, RANK_NAMES } from '../../kit/rules.js';
import { article } from '../president/rules.js';
import { ROUNDS, GUESSES, cardsFor, pays, turnOf, gain } from './rules.js';

const READY_MS = QUICK ? 600 : 3500, GUESS_MS = QUICK ? 2500 : 10000, SHOW_MS = QUICK ? 900 : 4000;

export default function start(ctx) {
  const P = ctx.players;
  const rounds = QUICK ? 3 : ROUNDS;
  const cards = cardsFor(rounds);
  const scores = new Map(P.map((p) => [p.id, 0])), rights = new Map(), best = new Map();
  let n = 0, phase = 'ready', deadline = 0, timer = 0;
  let picks = new Map(), gains = new Map(); // player id -> 'higher' or 'lower', and what it won

  const name = (card) => RANK_NAMES[rankOf(card)];
  const count = h('p', { class: 'tag' });
  const clock = countdown((left) => { if (phase === 'guess' && left > 0 && left <= 3) ctx.sound.play('tick'); });
  const table = h('div', { class: 'sn-cards' });
  const say = h('p', { class: 'status', role: 'status', text: 'Get ready. Is the next card higher or lower? The Ace is highest.' });
  const list = h('ol', { class: `roster${P.length > 8 ? ' many' : ''}` });
  ctx.root.append(h('div', { class: 'rx sn hl' },
    h('section', {}, h('div', { class: 'game-head' }, count, clock.el), h('div', { class: 'rx-field' }, table), say),
    h('section', {}, h('h2', { text: 'Points' }), list)));

  // ---------- what each phone is told ----------

  // The next card goes out only when it is turned.
  const tell = (id) => ctx.send(id, {
    phase, n: n + 1, of: rounds, pts: scores.get(id), shown: cards[n], pick: picks.get(id) ?? null,
    ...(phase === 'show' && { next: cards[n + 1], gain: gains.get(id) ?? 0 }),
  });
  const tellAll = () => P.forEach((p) => tell(p.id));

  // ---------- drawing ----------

  function draw() {
    const same = phase === 'show' && turnOf(cards[n], cards[n + 1]) === 'same';
    patch(table, `${n}.${phase === 'show'}`, () => [face(cards[n]), phase === 'show' ? face(cards[n + 1]) : back()]);
    count.textContent = `Card ${n + 1} of ${rounds}`;
    list.replaceChildren(...[...P].sort((a, b) => scores.get(b.id) - scores.get(a.id)).map((p) => rosterRow(p, {
      tag: phase === 'guess' ? (picks.has(p.id) ? 'Guessed' : '')
        : phase !== 'show' || same ? '' : gains.get(p.id) ? `+${gains.get(p.id)}` : picks.has(p.id) ? 'Wrong' : 'No guess',
      pts: scores.get(p.id),
    })));
  }

  // ---------- the cards ----------

  function ask() {
    phase = 'guess';
    picks = new Map();
    gains = new Map();
    deadline = Date.now() + GUESS_MS;
    clock.set(GUESS_MS);
    say.textContent = `Higher or lower than the ${name(cards[n])}? Guess on your phone.`;
    draw();
    tellAll();
    timer = setTimeout(turn, GUESS_MS);
  }

  function turn() {
    clearTimeout(timer);
    phase = 'show';
    clock.set(0);
    const shown = cards[n], next = cards[n + 1], what = turnOf(shown, next);
    for (const [id, guess] of picks) {
      const won = gain(shown, next, guess);
      if (!won) continue;
      gains.set(id, won);
      scores.set(id, scores.get(id) + won);
      rights.set(id, (rights.get(id) ?? 0) + 1);
      best.set(id, Math.max(best.get(id) ?? 0, won));
    }
    say.textContent = what === 'same' ? `Another ${name(next)}: the same rank. Nobody scores.`
      : `${article(rankOf(next)) === 'an' ? 'An' : 'A'} ${name(next)}: ${what}. ${gains.size} of ${P.length} guessed right.`;
    draw();
    tellAll();
    ctx.sound.play(gains.size ? 'join' : 'out');
    timer = setTimeout(() => {
      n++;
      if (n < rounds) { ask(); return; }
      ctx.end(rankBy(scores), statsFor(P, (p) => ({ Points: scores.get(p.id), Right: `${rights.get(p.id) ?? 0} of ${rounds}`, 'Best win': best.get(p.id) ?? 0 })));
    }, SHOW_MS);
  }

  // ---------- input from the phones (untrusted: check everything) ----------

  ctx.onInput((id, msg) => {
    if (phase !== 'guess' || !scores.has(id) || picks.has(id)) return; // the first guess counts
    if (!msg || !GUESSES.includes(msg.guess) || !pays(cards[n], msg.guess)) return; // nothing is higher than an Ace
    picks.set(id, msg.guess);
    tell(id);
    draw();
    if (P.every((p) => picks.has(p.id) || p.away)) turn(); // nobody left to wait for
  });

  draw();
  tellAll();
  timer = setTimeout(ask, READY_MS);
  return {
    sync(id) { if (scores.has(id)) tell(id); },
    stop() { clearTimeout(timer); clock.stop(); },
  };
}
