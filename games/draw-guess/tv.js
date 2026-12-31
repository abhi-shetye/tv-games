// Draw & Guess on the TV. One player draws a secret word on their phone. The drawing appears here and
// the others type guesses. A fast guess scores more, and the drawer scores for every player who gets it.
// The words are in words/general.json.
import { h, rosterRow, countdown } from '../../kit/pieces.js';
import { inkCanvas } from '../../kit/pads.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { memory } from '../../kit/seen.js';
import * as D from './rules.js';

const SHOW_MS = 6000; // how long the word stays up after a turn

export default function start(ctx) {
  const P = ctx.players;
  const byId = new Map(P.map((p) => [p.id, p]));
  const scores = new Map(P.map((p) => [p.id, 0]));
  const order = Array.from({ length: D.roundsFor(P.length) }, () => P.map((p) => p.id)).flat(); // who draws, turn by turn
  let pool = [], t = -1, phase = 'load', choices = [], word = '', deadline = 0, timer = 0, stopped = false;
  const seen = memory('draw-guess'); // the words this TV has not offered yet come first
  let strokes = [], inkUsed = 0;
  let got = new Map(); // guesser id -> points for this turn
  let notes = new Map(); // guesser id -> 'close' or 'wrong', for their last guess
  let feed = []; // the guesses shown on the TV
  const guessed = new Map(), gotYours = new Map(); // player id -> words guessed, and right guesses on their drawings
  const add = (map, id) => map.set(id, (map.get(id) ?? 0) + 1);
  const stats = () => statsFor(P, (p) => ({ Points: scores.get(p.id), Guessed: guessed.get(p.id) ?? 0, 'Got yours': gotYours.get(p.id) ?? 0 }));

  const hint = h('p', { class: 'dg-hint', 'aria-hidden': 'true' });
  const clock = countdown((left) => { if (phase === 'draw' && left > 0 && left <= 5) ctx.sound.play('tick'); });
  const ink = inkCanvas('The drawing. The line below it says what is happening.');
  const say = h('p', { class: 'status', role: 'status', text: 'Sharpening the pencils.' });
  const list = h('ol', { class: 'roster' + (P.length > 8 ? ' many' : '') });
  const feedEl = h('ul', { class: 'dg-feed' });
  ctx.root.append(h('div', { class: 'dg' },
    h('section', {}, h('div', { class: 'game-head' }, hint, clock.el), h('div', { class: 'paper' }, ink.el), say),
    h('section', {}, h('h2', { text: 'Scores' }), list, h('h2', { text: 'Guesses' }), feedEl)));

  const drawerId = () => order[t] ?? null;
  const guessers = () => P.length - 1;
  const letters = () => D.squash(word).length;

  // ---------- what each phone is told ----------

  function viewOf(id) {
    const drawing = id === drawerId();
    const v = { phase, drawer: drawerId(), turn: t + 1, turns: order.length, score: scores.get(id), ms: deadline ? Math.max(0, deadline - Date.now()) : 0 };
    if (phase === 'pick' && drawing) v.choices = choices;
    if (phase === 'draw') Object.assign(v, drawing ? { word, got: got.size, of: guessers() } : { hint: D.hint(word), mine: got.get(id) ?? null, note: notes.get(id) ?? null });
    if (phase === 'show') Object.assign(v, { word, gained: drawing ? got.size * D.DRAWER_POINTS : got.get(id) ?? 0 });
    return v;
  }

  function update() {
    const d = byId.get(drawerId());
    hint.textContent = phase === 'draw' ? D.hint(word) : phase === 'show' ? word : '';
    say.textContent = phase === 'pick' ? `${d.name} is picking a word. Turn ${t + 1} of ${order.length}.`
      : phase === 'draw' ? `${d.name} is drawing a word of ${letters()} letters. Type your guess on your phone.${got.size ? ` ${got.size} of ${guessers()} got it.` : ''}`
      : phase === 'show' ? `The word was ${word}. ${got.size ? `${got.size} of ${guessers()} got it.` : 'Nobody got it.'}`
      : say.textContent;
    const rows = [...P].sort((a, b) => scores.get(b.id) - scores.get(a.id));
    list.replaceChildren(...rows.map((p) => rosterRow(p, { now: p === d && phase !== 'show', tag: p === d ? 'Drawing' : got.has(p.id) ? 'Got it' : '', pts: scores.get(p.id) })));
    feedEl.replaceChildren(...feed.slice(P.length > 8 ? -3 : -6).map((f) => h('li', { class: f.ok ? 'ok' : null }, h('strong', { text: byId.get(f.id).name }), ` ${f.text}`)));
    clock.set(deadline ? deadline - Date.now() : 0);
    for (const p of P) ctx.send(p.id, viewOf(p.id));
  }

  // ---------- the turns ----------

  function nextTurn() {
    clearTimeout(timer);
    t++;
    while (t < order.length && byId.get(order[t]).away) t++; // a drawer who is away misses the turn
    if (t >= order.length) return ctx.end(rankBy(scores), stats());
    if (pool.length < 3) return ctx.end(rankBy(scores), stats()); // out of words: cannot happen with the pack that ships
    phase = 'pick';
    choices = pool.splice(0, 3);
    seen.add(choices);
    word = '';
    strokes = [];
    inkUsed = 0;
    got = new Map();
    notes = new Map();
    feed = [];
    ink.show(strokes);
    deadline = Date.now() + D.PICK_MS;
    timer = setTimeout(() => choose(0), D.PICK_MS);
    update();
  }

  function choose(i) {
    clearTimeout(timer);
    word = choices[i];
    phase = 'draw';
    deadline = Date.now() + D.DRAW_MS;
    timer = setTimeout(endTurn, D.DRAW_MS);
    ctx.sound.play('start');
    update();
  }

  function endTurn() {
    clearTimeout(timer);
    phase = 'show';
    deadline = 0;
    ctx.sound.play(got.size ? 'win' : 'out');
    update();
    timer = setTimeout(nextTurn, SHOW_MS);
  }

  // ---------- input from the phones (untrusted: check everything) ----------

  ctx.onInput((id, msg) => {
    if (!msg || typeof msg !== 'object' || !scores.has(id)) return;
    if (id === drawerId()) {
      if (phase === 'pick') { if (Number.isInteger(msg.pick) && choices[msg.pick]) choose(msg.pick); return; }
      if (phase !== 'draw') return;
      if (msg.clear) { strokes.length = 0; inkUsed = 0; ink.redraw(); return; }
      if (msg.undo) { inkUsed -= strokes.pop()?.length ?? 0; ink.redraw(); return; }
      if (!Array.isArray(msg.s) || inkUsed + msg.s.length > D.MAX_INK) return;
      const added = D.addInk(strokes, msg);
      if (added) { inkUsed += msg.s.length; ink.grew(added.stroke, added.from); }
      return;
    }
    if (phase !== 'draw' || got.has(id) || typeof msg.g !== 'string') return;
    const text = D.tidy(msg.g);
    const verdict = D.judge(text, word);
    if (verdict === 'right') {
      const points = D.guessPoints(deadline - Date.now());
      got.set(id, points);
      add(guessed, id);
      add(gotYours, drawerId());
      scores.set(id, scores.get(id) + points);
      scores.set(drawerId(), scores.get(drawerId()) + D.DRAWER_POINTS);
      feed.push({ id, text: 'got it!', ok: true });
      ctx.sound.play('join');
      if (P.every((p) => p.id === drawerId() || got.has(p.id) || p.away)) return endTurn();
    } else if (text) {
      notes.set(id, verdict);
      feed.push({ id, text: verdict === 'close' ? 'is close!' : `guessed "${text}"` }); // a close guess is not shown: it would give the word away
    }
    update();
  });

  // ---------- start ----------

  fetch(new URL('./words/general.json', import.meta.url)).then((r) => r.json()).then((words) => {
    if (stopped) return;
    pool = seen.order([...new Set((Array.isArray(words) ? words : []).filter((w) => typeof w === 'string' && D.squash(w)))]);
    if (pool.length < 3) throw new Error('The word list is too short.');
    nextTurn();
  }).catch((err) => {
    console.error(err);
    if (!stopped) say.textContent = 'The words could not be loaded. The host can end the game from the host menu on their phone.';
  });

  return {
    sync(id) {
      if (!scores.has(id)) return;
      ctx.send(id, viewOf(id));
      if (phase !== 'draw' || id !== drawerId()) return;
      // The drawer's phone is back: send the drawing so far, in pieces small enough for one message each.
      ctx.send(id, { ink: 'start' });
      for (const stroke of strokes) {
        for (let i = 0; i < stroke.length; i += D.MAX_BATCH) ctx.send(id, { ink: { n: i ? 0 : 1, s: stroke.slice(i, i + D.MAX_BATCH) } });
      }
      ctx.send(id, { ink: 'end' });
    },
    skip() { if (phase === 'pick') nextTurn(); else if (phase === 'draw') endTurn(); },
    stop() { stopped = true; clearTimeout(timer); clock.stop(); ink.destroy(); },
  };
}
