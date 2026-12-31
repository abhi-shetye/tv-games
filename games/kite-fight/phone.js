// Kite Fight on a phone: a stick that flies your kite. Cross another string while your kite is the faster one.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { hint: 'Drag to fly' }, (x, y) => ctx.send({ s: [x, y] }, true));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || typeof v.phase !== 'string') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.up);
    pad.say.textContent = v.phase === 'count' ? `${v.of === 1 ? '' : `Round ${v.round} of ${v.of}. `}Find your kite.`
      : v.phase === 'play' ? (v.up ? 'Fly across another string. The faster kite cuts the slower one, so keep moving.' : 'Your string is cut. You are out this round.')
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
