// Flap Race on a phone: one big button. Every tap is a flap.
import { buttonpad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Flap'], () => ctx.send({ flap: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    pad.say.textContent = v.phase === 'count' ? `Round ${v.round} of ${v.of}. Get ready to flap.`
      : v.phase === 'play' ? (v.alive ? 'Tap to flap. Fly through the gaps.' : 'You are out this round.')
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
