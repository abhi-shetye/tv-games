// Rock Fall on a phone: a stick and nothing else. The piece moves the way the stick is held, as fast as it is tilted.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { hint: 'Drag to move' }, (x, y) => ctx.send({ s: [x, y] }, true));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    pad.say.textContent = v.phase === 'count' ? `Round ${v.round} of ${v.of}. Find your piece.`
      : v.phase === 'play' ? (v.alive ? 'Drag to move. Do not touch a rock.' : 'You are out this round.')
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
