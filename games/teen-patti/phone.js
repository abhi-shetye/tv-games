// Teen Patti on a phone: your three cards (face down until you look), your chips and the bets you may make.
import { h, patch } from '../../kit/pieces.js';
import { face, back } from '../../kit/cards.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const mine = h('div', { class: 'tp-mine' });
  const acts = h('div', { class: 'board-acts two' });
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, mine, acts, tip);
  let v = null;

  const go = (what) => () => ctx.send({ do: what });
  const btn = (f, label, what, cls = '') => h('button', { class: `btn ${cls}`.trim(), type: 'button', 'data-f': f, onclick: go(what) }, label);

  function render() {
    const turn = !!v.opts;
    say.textContent = turn ? `Your turn. The pot is ${v.pot}.` : v.note;
    patch(mine, JSON.stringify([v.cards, v.kind, v.canSee, v.packed, v.hand, v.won]), () => [
      h('div', { class: 'cards', role: 'group', 'aria-label': v.cards ? 'Your cards' : 'Your cards, face down' }, v.cards ? v.cards.map((c) => face(c)) : [back(), back(), back()]),
      h('p', { class: 'big', text: v.won ? 'You win this hand.' : v.packed ? 'You packed this hand.' : v.kind ? `You hold: ${v.kind.toLowerCase()}.` : 'You are playing blind.' }),
      v.canSee ? btn('see', 'See your cards', 'see', 'quiet') : null,
    ]);
    patch(acts, JSON.stringify(v.opts), () => (turn ? [
      btn('call', `Bet ${v.opts.call}${v.seen ? '' : ' blind'}`, 'call'),
      v.opts.raise != null ? btn('raise', `Raise: pay ${v.opts.raise}`, 'raise') : null,
      v.opts.show != null ? btn('show', `Show: pay ${v.opts.show}`, 'show') : null,
      btn('pack', 'Pack', 'pack', 'warn'),
    ] : []));
    tip.textContent = `Hand ${v.hand} of ${v.hands}. You have ${v.chips} chips. The stake is ${v.stake}: blind players pay ${v.stake}, players who have seen their cards pay ${v.stake * 2}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || typeof msg.pot !== 'number') return;
    if (msg.opts && !v?.opts) ctx.buzz(60);
    v = msg;
    render();
  });

  return { stop() {} };
}
