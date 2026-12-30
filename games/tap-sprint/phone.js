// Tap Sprint on a phone: two big buttons, one for each foot. Tap them in turn, as fast as you can.
import { buttonpad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Left foot', 'Right foot'], (i) => ctx.send({ f: i }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !!v.home);
    pad.say.textContent = v.phase === 'count' ? `Sprint ${v.round} of ${v.of}. Get ready.`
      : v.phase === 'play' ? (v.home ? 'You are home!' : 'Run! Left, right, left, right. The same foot twice trips you.')
        : `${v.took} won that sprint. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
