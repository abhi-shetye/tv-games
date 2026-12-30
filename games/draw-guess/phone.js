// Draw & Guess on a phone. The drawer gets three words to pick from and then a drawing pad.
// Everyone else gets a box to type guesses in.
import { h, countdown } from '../../kit/pieces.js';
import { addInk } from './rules.js';

export default function start(ctx) {
  const me = ctx.me.id;
  const name = (id) => ctx.players.find((p) => p.id === id)?.name ?? 'Someone';
  const say = h('p', { class: 'game-say', role: 'status', text: 'Get ready.' });
  const clock = countdown();
  const body = h('div', { class: 'dg-body' });
  const foot = h('p', { class: 'fine' });
  ctx.root.append(h('div', { class: 'game-head' }, say, clock.el), body, foot);

  let pad = null, replay = null, built = '', note = null, buzzed = '';

  // Build the middle of the screen. It is rebuilt only when the turn or your part in it changes,
  // so a half-typed guess or a half-drawn line is never thrown away.
  function build(kind, v) {
    pad?.destroy();
    pad = null;
    note = null;
    if (kind === 'pick') {
      body.replaceChildren(h('div', { class: 'dg-words' }, v.choices.map((w, i) => h('button', { class: 'btn wide', type: 'button', text: w, onclick: () => ctx.send({ pick: i }) }))));
    } else if (kind === 'draw') {
      pad = ctx.pads.draw((batch) => ctx.send(batch));
      body.replaceChildren(pad.el, h('div', { class: 'row-actions' },
        h('button', { class: 'btn quiet', type: 'button', text: 'Undo', onclick: () => { if (pad.undo()) ctx.send({ undo: 1 }); } }),
        h('button', { class: 'btn quiet', type: 'button', text: 'Clear', onclick: () => { if (pad.clear()) ctx.send({ clear: 1 }); } })));
      pad.load([]); // the pad is on the page now, so it can size itself
    } else if (kind === 'guess') {
      const input = h('input', { id: 'dg-guess', maxlength: '40', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send' });
      note = h('p', { class: 'dg-note', role: 'status' });
      body.replaceChildren(
        h('p', { class: 'dg-hint', 'aria-hidden': 'true', text: v.hint }),
        h('form', {
          class: 'inline-form',
          onsubmit(e) {
            e.preventDefault();
            const g = input.value.trim();
            if (g) ctx.send({ g });
            input.value = '';
            input.focus();
          },
        }, h('div', { class: 'field' }, h('label', { for: 'dg-guess', text: 'Your guess' }), input), h('button', { class: 'btn', type: 'submit', text: 'Guess' })),
        note);
    } else {
      body.replaceChildren();
    }
  }

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.ink) { // the TV sends the drawing back after this phone dropped out
      if (v.ink === 'start') replay = [];
      else if (v.ink === 'end') { if (replay && pad) pad.load(replay); replay = null; }
      else if (replay) addInk(replay, v.ink);
      return;
    }
    const drawing = v.drawer === me;
    const kind = v.phase === 'pick' ? (drawing ? 'pick' : 'wait')
      : v.phase === 'draw' ? (drawing ? 'draw' : v.mine != null ? 'got' : 'guess')
      : v.phase;
    const key = `${v.turn}:${kind}`;
    if (key !== built) { built = key; build(kind, v); }
    clock.set(v.ms);

    say.textContent = kind === 'pick' ? 'Your turn to draw. Pick a word.'
      : kind === 'wait' ? `${name(v.drawer)} is picking a word.`
      : kind === 'draw' ? `Draw: ${v.word}`
      : kind === 'guess' ? `${name(v.drawer)} is drawing. What is it?`
      : kind === 'got' ? `You got it! ${v.mine} points.`
      : kind === 'show' ? `The word was ${v.word}.${v.gained ? ` You scored ${v.gained} this turn.` : ''}`
      : 'Get ready.';
    if (note) note.textContent = v.note === 'close' ? 'Close! Try again.' : v.note === 'wrong' ? 'Not that. Try again.' : '';
    if (kind === 'got' && buzzed !== key) { buzzed = key; ctx.buzz(60); }

    foot.textContent = kind === 'draw' ? `${v.got} of ${v.of} have guessed it. Do not write letters or numbers.`
      : v.turns ? `Turn ${v.turn} of ${v.turns}. You have ${v.score} points.` : '';
  });

  return { stop() { clock.stop(); pad?.destroy(); } };
}
