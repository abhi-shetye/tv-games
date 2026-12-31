// Skip Rope on a phone: one big button. Tap it to be in the air when the rope passes your feet.
import { buttonpad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Jump'], () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    pad.say.textContent = v.phase === 'count' ? `${v.of > 1 ? `Round ${v.round} of ${v.of}. ` : ''}Find your piece in the row.`
      : v.phase === 'play' ? (v.alive ? 'Tap Jump when the rope comes down to your feet. A tap in the air does nothing.' : 'The rope caught you. You are out this round.')
        : `${v.took} won${v.of > 1 ? ' that round' : ''}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
