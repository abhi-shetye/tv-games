// Statues on a phone: one big button. Hold it to run, let go to stand still.
import { h } from '../../kit/pieces.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const key = ctx.pads.hold('Run', (on) => ctx.send({ h: on ? 1 : 0 }), 'dash');
  const pad = h('div', { class: 'arena-pads keys st-pads' }, say, key.el);
  ctx.root.append(pad);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    const idle = v.phase === 'play' && (!!v.home || !!v.caught); // the button does nothing just now
    pad.classList.toggle('out', idle);
    if (idle) key.el.setAttribute('aria-disabled', 'true'); else key.el.removeAttribute('aria-disabled');
    say.textContent = v.phase === 'count' ? `${v.of > 1 ? `Round ${v.round} of ${v.of}. ` : ''}Find your piece at the start.`
      : v.phase === 'play' ? (v.home ? 'You are home!'
        : v.caught ? 'The watcher saw you move. You are back at the start. Wait until it looks away.'
          : 'Hold Run while the watcher looks away. Let go when it starts to turn.')
        : `${v.took} won${v.of > 1 ? ' that round' : ''}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { key.destroy(); } };
}
