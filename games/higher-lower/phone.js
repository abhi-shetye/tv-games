// Higher or Lower on a phone: the card to beat and two buttons. Each button says what a right guess wins.
import { h, patch } from '../../kit/pieces.js';
import { rankOf, RANK_NAMES } from '../../kit/rules.js';
import { face } from '../../kit/cards.js';
import { article } from '../president/rules.js';
import { GUESSES, pays, turnOf } from './rules.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Get ready.' });
  const table = h('div', { class: 'hl-card' });
  const acts = h('div', { class: 'bluff-acts hl-acts' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, table, acts, tip);
  const name = (card) => RANK_NAMES[rankOf(card)];
  let seen = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || typeof v.phase !== 'string' || !Number.isInteger(v.shown)) return;
    const show = v.phase === 'show' && Number.isInteger(v.next), open = v.phase === 'guess' && !v.pick;
    const what = show ? turnOf(v.shown, v.next) : null;
    say.textContent = open ? `Higher or lower than the ${name(v.shown)}?`
      : v.phase === 'guess' ? `You said ${v.pick}. Wait for the others.`
      : !show ? 'Get ready. Is the next card higher or lower?'
      : what === 'same' ? `Another ${name(v.next)}: the same rank. Nobody scores.`
      : `${article(rankOf(v.next)) === 'an' ? 'An' : 'A'} ${name(v.next)}: ${what}. ${v.gain ? `You win ${v.gain}.` : v.pick ? 'You were wrong.' : 'You did not guess.'}`;
    patch(table, JSON.stringify([v.shown, show && v.next]), () => [face(v.shown), show && face(v.next)]);
    patch(acts, JSON.stringify([v.shown, open, v.pick]), () => GUESSES.map((guess) => {
      const wins = pays(v.shown, guess);
      return h('button', { class: 'btn', type: 'button', 'data-f': guess, disabled: !open || !wins, 'aria-pressed': String(v.pick === guess), onclick: () => ctx.send({ guess }) },
        guess === 'higher' ? 'Higher' : 'Lower', h('span', { class: 'n', text: wins ? `wins ${wins}` : 'cannot be' }));
    }));
    tip.textContent = `Card ${v.n} of ${v.of}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}. The Ace is highest and the Two lowest.`;
    const key = `${v.n}.${v.phase}`; // one buzz when a card comes up, and one when you win
    if (key !== seen && (v.phase === 'guess' || (show && v.gain))) { seen = key; ctx.buzz(show ? 120 : 40); }
  });

  return { stop() {} };
}
