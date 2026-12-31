// Rising Tide on a phone: a stick to run left and right, and a Jump button.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Jump', hint: 'Drag left and right' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    const many = v.of > 1; // one round only: its number is left out
    pad.off(v.phase === 'play' && !v.alive);
    pad.say.textContent = v.phase === 'count' ? `${many ? `Round ${v.round} of ${v.of}. ` : ''}Find your piece.`
      : v.phase === 'play' ? (v.alive ? 'Run with the stick and jump up the ledges. Do not touch the sea.' : `You are out${many ? ' this round' : ''}.`)
        : `${v.took} won${many ? ' that round' : ''}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
