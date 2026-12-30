// Quiz on a phone: four large answer buttons, a countdown and one line that says how you did.
import { h, patch, places, countdown } from '../../kit/pieces.js';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Get ready.' });
  const clock = countdown();
  const ask = h('p', { class: 'quiz-pq' });
  const list = h('div', { class: 'quiz-picks' });
  const foot = h('p', { class: 'fine' });
  ctx.root.append(h('div', { class: 'game-head' }, say, clock.el), ask, list, foot);
  let buzzed = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    const asking = v.phase === 'ask', reveal = v.phase === 'reveal';
    const open = asking && v.picked == null;
    clock.set(asking ? v.ms : 0);
    ask.textContent = v.q ?? '';

    say.textContent = open ? 'Pick your answer.'
      : asking ? `Locked in: ${LETTERS[v.picked]}. Wait for the others.`
      : !reveal ? 'Get ready. The question shows on the TV, the answers show here.'
      : v.picked == null ? `Time ran out. The answer was ${LETTERS[v.answer]}.`
      : v.picked === v.answer ? `Right! You win ${v.gained} points.`
      : `Wrong. The answer was ${LETTERS[v.answer]}.`;

    if (reveal && buzzed !== `r${v.n}`) { buzzed = `r${v.n}`; ctx.buzz(v.picked === v.answer ? 60 : 200); }

    patch(list, JSON.stringify([v.n, v.phase, v.picked]), () => (v.options ?? []).map((text, i) => {
      const mine = v.picked === i, right = reveal && v.answer === i;
      const note = right ? (mine ? 'Correct, your answer' : 'Correct') : mine ? (reveal ? 'Your answer' : 'Locked in') : '';
      return h('button', {
        class: `btn wide quiz-pick${right ? ' right' : mine ? (reveal ? ' missed' : ' mine') : ''}`, type: 'button', 'data-f': `o${i}`,
        disabled: !open, onclick: () => ctx.send({ pick: i }),
      }, h('span', { class: 'letter', text: LETTERS[i] }), h('span', { class: 'text', text }), note && h('span', { class: 'tag', text: note }));
    }));

    foot.textContent = v.total ? `${v.n ? `Question ${v.n} of ${v.total}. ` : ''}${v.score} points, ${places(v.place - 1)} place.` : '';
  });

  return { stop() { clock.stop(); } };
}
