// Quiz on the TV: ten questions with four answers each, and fifteen seconds to pick one on your phone.
// A right answer scores 500 points plus up to 500 for speed. The questions are in packs/general.json.
import { h, token, rosterRow, countdown } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { memory } from '../../kit/seen.js';
import { ROUNDS, ANSWER_MS, validQuestion, pickQuestions, score } from './rules.js';

const READY_MS = 4000, REVEAL_MS = 6000;
const LETTERS = ['A', 'B', 'C', 'D'];

export default function start(ctx) {
  const P = ctx.players;
  const scores = new Map(P.map((p) => [p.id, 0]));
  let questions = [], n = -1, phase = 'load', deadline = 0, timer = 0, stopped = false;
  let picks = new Map(); // player id -> { i: the option picked, left: ms left when it was picked }
  let gains = new Map(); // player id -> points won on this question
  const rights = new Map(), fastest = new Map(); // player id -> right answers, and the quickest one in ms

  const count = h('p', { class: 'tag' });
  const clock = countdown((left) => { if (phase === 'ask' && left > 0 && left <= 3) ctx.sound.play('tick'); });
  const ask = h('h2', { class: 'quiz-q', text: 'Shuffling the questions.' });
  const opts = h('ol', { class: 'quiz-opts' });
  const say = h('p', { class: 'status', role: 'status' });
  const board = h('ol', { class: 'roster' + (P.length > 8 ? ' many' : '') });
  ctx.root.append(h('div', { class: 'quiz' + (P.length > 8 ? ' many' : '') },
    h('section', {}, h('div', { class: 'game-head' }, count, clock.el), ask, opts, say),
    h('section', {}, h('h2', { text: 'Scores' }), board)));

  const cur = () => questions[n];
  const placeOf = (id) => 1 + [...scores.values()].filter((s) => s > scores.get(id)).length;

  // ---------- what each phone is told ----------

  function viewOf(id) {
    const v = { phase, n: n + 1, total: questions.length, score: scores.get(id), place: placeOf(id) };
    if (phase !== 'ask' && phase !== 'reveal') return v;
    Object.assign(v, { q: cur().q, options: cur().options, picked: picks.get(id)?.i ?? null });
    if (phase === 'ask') v.ms = Math.max(0, deadline - Date.now());
    else Object.assign(v, { answer: cur().answer, gained: gains.get(id) ?? 0 }); // the answer goes out only now
    return v;
  }
  const tell = (id) => ctx.send(id, viewOf(id));
  const tellAll = () => P.forEach((p) => tell(p.id));

  // ---------- drawing ----------

  function drawBoard() {
    const rows = [...P].sort((a, b) => scores.get(b.id) - scores.get(a.id));
    board.replaceChildren(...rows.map((p) => rosterRow(p, {
      tag: phase === 'ask' ? (picks.has(p.id) ? 'Answered' : '') : phase === 'reveal' && gains.get(p.id) ? `+${gains.get(p.id)}` : '',
      pts: scores.get(p.id),
    })));
  }

  function drawOptions() {
    const reveal = phase === 'reveal';
    opts.replaceChildren(...cur().options.map((text, i) => h('li', { class: reveal ? (i === cur().answer ? 'right' : 'wrong') : null },
      h('span', { class: 'letter', text: LETTERS[i] }),
      h('span', { class: 'text', text }),
      h('span', { class: 'tag', text: reveal && i === cur().answer ? 'Correct' : '' }),
      h('span', { class: 'who' }, reveal && P.filter((p) => picks.get(p.id)?.i === i).map((p) => token(p.token, p.name, true))))));
  }

  // ---------- the rounds ----------

  function next() {
    n++;
    if (n >= questions.length) {
      return ctx.end(rankBy(scores), statsFor(P, (p) => ({
        Points: scores.get(p.id), Right: `${rights.get(p.id) ?? 0} of ${questions.length}`,
        Fastest: fastest.has(p.id) ? `${(fastest.get(p.id) / 1000).toFixed(1)} s` : 'None',
      })));
    }
    phase = 'ask';
    picks = new Map();
    gains = new Map();
    deadline = Date.now() + ANSWER_MS;
    count.textContent = `Question ${n + 1} of ${questions.length}`;
    ask.textContent = cur().q;
    say.textContent = 'Pick your answer on your phone. You have 15 seconds.';
    clock.set(ANSWER_MS);
    drawOptions();
    drawBoard();
    tellAll();
    ctx.sound.play('start');
    timer = setTimeout(reveal, ANSWER_MS);
  }

  function reveal() {
    clearTimeout(timer);
    phase = 'reveal';
    clock.set(0);
    for (const [id, pick] of picks) {
      const won = score(pick.i === cur().answer, pick.left);
      gains.set(id, won);
      scores.set(id, scores.get(id) + won);
      if (pick.i !== cur().answer) continue;
      rights.set(id, (rights.get(id) ?? 0) + 1);
      fastest.set(id, Math.min(fastest.get(id) ?? ANSWER_MS, ANSWER_MS - pick.left));
    }
    const right = [...picks.values()].filter((p) => p.i === cur().answer).length;
    say.textContent = `The answer is ${LETTERS[cur().answer]}: ${cur().options[cur().answer]}. ${right} of ${P.length} got it.`;
    drawOptions();
    drawBoard();
    tellAll();
    ctx.sound.play(right ? 'join' : 'out');
    timer = setTimeout(next, REVEAL_MS);
  }

  // ---------- input from the phones (untrusted: check everything) ----------

  ctx.onInput((id, msg) => {
    if (phase !== 'ask' || !scores.has(id) || picks.has(id)) return; // the first answer counts
    if (!msg || !Number.isInteger(msg.pick) || msg.pick < 0 || msg.pick > 3) return;
    picks.set(id, { i: msg.pick, left: deadline - Date.now() });
    tell(id);
    drawBoard();
    if (P.every((p) => picks.has(p.id) || p.away)) reveal(); // nobody left to wait for
  });

  // ---------- start ----------

  fetch(new URL('./packs/general.json', import.meta.url)).then((r) => r.json()).then((pack) => {
    if (stopped) return;
    const seen = memory('quiz', (x) => x.q); // the questions this TV has not asked yet come first
    const fresh = seen.order((Array.isArray(pack) ? pack : []).filter(validQuestion)).slice(0, ROUNDS);
    seen.add(fresh);
    questions = pickQuestions(fresh, ROUNDS);
    if (!questions.length) throw new Error('The question pack is empty.');
    phase = 'ready';
    count.textContent = `${questions.length} questions`;
    ask.textContent = 'Get ready. Answer on your phone.';
    say.textContent = 'A right answer scores 500 points, plus up to 500 for speed.';
    drawBoard();
    tellAll();
    timer = setTimeout(next, READY_MS);
  }).catch((err) => {
    console.error(err);
    if (stopped) return;
    ask.textContent = 'The questions could not be loaded.';
    say.textContent = 'The host can end the game from the host menu on their phone.';
  });

  return {
    sync: tell,
    stop() { stopped = true; clearTimeout(timer); clock.stop(); },
  };
}
