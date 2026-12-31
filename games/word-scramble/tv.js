// Word Scramble on the TV: a word with its letters mixed up, as letter tiles. Everyone types the word on their
// phone, and the first to get it scores most. Eight words. The words are in words/general.json.
import { h, rosterRow, countdown, places, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { memory } from '../../kit/seen.js';
import * as W from './rules.js';
import { tileRow } from './phone.js'; // the tiles look the same on both screens

export default function start(ctx) {
  const P = ctx.players, byId = new Map(P.map((p) => [p.id, p]));
  const tune = QUICK ? W.QUICK_TUNE : W.TUNE;
  let s = null, timer = 0, stopped = false;
  const solved = new Map(), fastest = new Map(); // player id -> words solved, and the quickest one in ms

  const count = h('p', { class: 'tag' });
  const clock = countdown((left) => { if (s?.phase === 'ask' && left > 0 && left <= 3) ctx.sound.play('tick'); });
  const tiles = h('div', { class: 'ws-tiles', role: 'img', 'aria-label': 'No word yet' });
  const slots = h('div', { class: 'ws-tiles ws-slots', role: 'img', 'aria-label': 'No word yet' });
  const say = h('p', { class: 'status', role: 'status', text: 'Shuffling the letters.' });
  const list = h('ol', { class: `roster${P.length > 8 ? ' many' : ''}` });
  ctx.root.append(h('div', { class: 'ws' },
    h('section', {}, h('div', { class: 'game-head' }, count, clock.el), tiles, slots, say),
    h('section', {}, h('h2', { text: 'Points' }), list)));

  // ---------- what each phone is told ----------

  function viewOf(id) {
    const v = { phase: s?.phase ?? 'ready', n: (s?.n ?? -1) + 1, of: s?.words.length ?? 0, pts: s?.totals.get(id) ?? 0 };
    if (v.phase !== 'ask' && v.phase !== 'show') return v;
    const at = s.got.indexOf(id);
    Object.assign(v, { mixed: s.mixed[s.n], hint: s.hinted ? s.words[s.n][0] : '', place: at < 0 ? null : at + 1, wrong: s.wrong.has(id) });
    if (v.phase === 'ask') v.ms = Math.max(0, s.at - performance.now());
    else v.word = s.words[s.n]; // the word goes out only now
    return v;
  }
  const tell = (id) => ctx.send(id, viewOf(id));

  // ---------- drawing ----------

  function draw() {
    const asking = s.phase === 'ask', word = s.words[s.n] ?? '', mixed = s.mixed[s.n] ?? '';
    count.textContent = s.n < 0 ? `${s.words.length} words` : `Word ${s.n + 1} of ${s.words.length}`;
    if (word) {
      tileRow(tiles, [...mixed], `The mixed-up letters: ${[...mixed].join(', ')}`);
      tileRow(slots, [...word].map((ch, i) => (!asking || (s.hinted && i === 0) ? ch : '')),
        !asking ? `The word: ${word}` : s.hinted ? `The word has ${word.length} letters and starts with ${word[0]}` : `The word has ${word.length} letters`);
    }
    say.textContent = !word ? 'Get ready. Each word has its letters mixed up. Type the word on your phone.'
      : asking ? `Type the word on your phone. You have ${tune.ms / 1000} seconds.${s.hinted ? ` It starts with ${word[0].toUpperCase()}.` : ''}${s.got.length ? ` ${s.got.length} of ${P.length} ${s.got.length === 1 ? 'has' : 'have'} it.` : ''}`
      : `The word was ${word}. ${s.got.length ? `${byId.get(s.got[0]).name} got it first. ${s.got.length} of ${P.length} got it.` : 'Nobody got it.'}`;
    clock.set(asking ? s.at - performance.now() : 0);
    const rows = [...P].sort((a, b) => s.totals.get(b.id) - s.totals.get(a.id));
    list.replaceChildren(...rows.map((p) => {
      const at = s.got.indexOf(p.id);
      return rosterRow(p, { tag: at < 0 || !word ? '' : asking ? 'Got it' : places(at), pts: s.totals.get(p.id) }); // when the word is shown: the order they got it in
    }));
  }

  function update() {
    draw();
    P.forEach((p) => tell(p.id));
  }

  // ---------- the words ----------

  function pump() {
    const what = W.tick(s, performance.now(), P.filter((p) => !p.away).map((p) => p.id));
    if (!what) return;
    if (what === 'over') {
      ctx.end(rankBy(s.totals), statsFor(P, (p) => ({
        Points: s.totals.get(p.id), Solved: `${solved.get(p.id) ?? 0} of ${s.words.length}`,
        Fastest: fastest.has(p.id) ? `${(fastest.get(p.id) / 1000).toFixed(1)} s` : '-',
      })));
      return;
    }
    ctx.sound.play(what === 'ask' ? 'start' : what === 'hint' ? 'tick' : s.got.length ? 'win' : 'out');
    update();
  }

  // ---------- input from the phones (untrusted: the rules check everything) ----------

  ctx.onInput((id, msg) => {
    if (!s || !msg || typeof msg !== 'object') return;
    pump(); // the clock first: a guess after the time is up does not count
    const verdict = W.guess(s, id, msg.g);
    if (!verdict) return;
    if (verdict === 'right') {
      solved.set(id, (solved.get(id) ?? 0) + 1);
      fastest.set(id, Math.min(fastest.get(id) ?? Infinity, performance.now() - s.from));
      ctx.sound.play('join');
      draw();
    }
    tell(id);
    pump(); // that may have been the last player the word was waiting for
  });

  // ---------- start ----------

  fetch(new URL('./words/general.json', import.meta.url)).then((r) => r.json()).then((words) => {
    if (stopped) return;
    const seen = memory('word-scramble'); // the words this TV has not shown yet come first
    const fresh = seen.order([...new Set((Array.isArray(words) ? words : []).filter(W.validWord))]).slice(0, tune.words);
    seen.add(fresh);
    s = W.newGame(P.map((p) => p.id), fresh, performance.now(), Math.random, tune);
    if (!s.words.length) throw new Error('The word list is empty.');
    update();
    timer = setInterval(pump, 100);
  }).catch((err) => {
    console.error(err);
    s = null;
    if (!stopped) say.textContent = 'The words could not be loaded. The host can end the game from the host menu on their phone.';
  });

  return {
    sync: tell,
    stop() { stopped = true; clearInterval(timer); clock.stop(); },
  };
}
