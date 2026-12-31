// Word Scramble on a phone: the mixed-up letters, a box to type the word in, and one line that says how you did.
import { h, places, countdown } from '../../kit/pieces.js';

// Fill a row of letter tiles: one for each letter, and an empty place for ''. label says it to a screen reader.
// The TV uses it too.
export function tileRow(el, letters, label) {
  el.style.setProperty('--n', Math.max(1, letters.length));
  el.setAttribute('aria-label', label);
  el.replaceChildren(...letters.map((ch) => h('span', { class: ch ? null : 'gap', text: ch })));
}

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Get ready.' });
  const clock = countdown();
  const tiles = h('div', { class: 'ws-tiles', role: 'img', 'aria-label': 'No word yet' });
  const body = h('div', { class: 'ws-body' });
  const foot = h('p', { class: 'fine' });
  ctx.root.append(h('div', { class: 'game-head' }, say, clock.el), tiles, body, foot);
  let built = '', note = null, buzzed = '';

  // Build what stands under the letters. It is rebuilt only when the word or your part in it changes, so a
  // half-typed answer is never thrown away.
  function build(kind, v) {
    note = null;
    if (kind === 'got') return body.replaceChildren(h('p', { class: 'ws-got', 'aria-hidden': 'true', text: places(v.place - 1) })); // a big stamp; the status line says it in words
    if (kind !== 'guess') return body.replaceChildren();
    const input = h('input', { id: 'ws-guess', maxlength: '20', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send' });
    note = h('p', { class: 'ws-note', role: 'status' });
    body.replaceChildren(
      h('form', {
        class: 'inline-form',
        onsubmit(e) {
          e.preventDefault();
          const g = input.value.trim();
          if (g) ctx.send({ g });
          input.value = '';
          input.focus(); // the keyboard stays open for the next try
        },
      }, h('div', { class: 'field' }, h('label', { for: 'ws-guess', text: 'Your answer' }), input), h('button', { class: 'btn', type: 'submit', text: 'Send' })),
      note);
    input.focus(); // where the browser allows it the keyboard is up at once: this is a race
  }

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || typeof v.phase !== 'string') return;
    const asking = v.phase === 'ask', shown = v.phase === 'show';
    const kind = v.place != null && (asking || shown) ? 'got' : asking ? 'guess' : v.phase;
    const key = `${v.n}:${kind}`;
    if (key !== built) { built = key; build(kind, v); }
    clock.set(asking ? v.ms : 0);

    const letters = [...(v.word ?? v.mixed ?? '')];
    tileRow(tiles, letters, !letters.length ? 'No word yet' : shown ? `The word: ${v.word}` : `The mixed-up letters: ${letters.join(', ')}`);
    const place = v.place != null ? places(v.place - 1) : '';
    say.textContent = shown ? `The word was ${v.word}. ${place ? `You were ${place}.` : 'You did not get it.'}`
      : kind === 'got' ? `Right! You were ${place}. Wait for the others.`
      : asking ? `Unscramble the word and send it.${v.hint ? ` It starts with ${v.hint.toUpperCase()}.` : ''}`
      : v.phase === 'over' ? 'That was the last word.'
      : 'Get ready. The TV shows a word with its letters mixed up.';
    if (note) note.textContent = v.wrong ? 'Not that. Try again.' : '';
    if (kind === 'got' && buzzed !== key) { buzzed = key; ctx.buzz(60); }

    foot.textContent = v.of ? `${v.n ? `Word ${v.n} of ${v.of}. ` : ''}You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.` : '';
  });

  return { stop() { clock.stop(); } };
}
