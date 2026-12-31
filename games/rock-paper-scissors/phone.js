// Rock Paper Scissors on a phone: three big buttons, each a drawn hand with its word. Pick one in secret; you
// may change it until the time is up. The buttons fire when the finger lands.
import { h, countdown } from '../../kit/pieces.js';
import { chit } from './art.js';
import { HANDS } from './rules.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Get ready.' });
  const clock = countdown();
  const foot = h('p', { class: 'fine' });
  let v = null, buzzed = 0;

  // The three buttons stay for the whole game; only their marks change.
  const keys = HANDS.map((name, i) => {
    const key = ctx.pads.press(name, () => { if (v?.phase === 'pick') ctx.send({ pick: i }); }, 'quiet rps-key');
    const mark = h('span', { class: 'tag' });
    key.el.setAttribute('aria-pressed', 'false');
    key.el.prepend(chit(i));
    key.el.append(mark);
    return { ...key, mark };
  });
  ctx.root.append(h('div', { class: 'game-head' }, say, clock.el), h('div', { class: 'rps-keys' }, keys.map((k) => k.el)), foot);

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || typeof msg.phase !== 'string') return;
    v = msg;
    const picking = v.phase === 'pick', shown = v.phase === 'reveal', mine = HANDS[v.pick];
    clock.set(picking ? v.ms : 0);
    say.textContent = picking ? (mine ? `You picked ${mine}. You may change it until the time is up.` : 'Pick one. Nobody sees it yet.')
      : !shown ? 'Get ready.'
        : mine ? `You picked ${mine}. You beat ${v.won} and lost to ${v.lost}.` : 'You did not pick. No points this round.';
    keys.forEach((k, i) => {
      k.el.setAttribute('aria-pressed', String(v.pick === i));
      k.mark.textContent = v.pick === i ? 'Your pick' : '';
      if (picking) k.el.removeAttribute('aria-disabled'); else k.el.setAttribute('aria-disabled', 'true');
    });
    foot.textContent = !v.round ? '' : `Round ${v.round} of ${v.rounds}. ${shown && mine ? `+${v.won} this round. ` : ''}You have ${v.score} ${v.score === 1 ? 'point' : 'points'}.`;
    if (picking && buzzed !== v.round) { buzzed = v.round; ctx.buzz(60); } // a new round: time to pick
  });

  return { stop() { clock.stop(); keys.forEach((k) => k.destroy()); } };
}
