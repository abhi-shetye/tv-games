// Tied Together on a phone: a stick, and a line that says who you are tied to and whether the rope is still there.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { hint: 'Drag to steer' }, (x, y) => ctx.send({ s: [x, y] }, true));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    const mate = typeof v.mate === 'string' ? v.mate : null, round = v.of > 1 ? `Round ${v.round} of ${v.of}. ` : '';
    pad.say.textContent = v.phase === 'count' ? `${round}${mate ? `You are tied to ${mate}.` : 'You play without a rope.'} Find your piece.`
      : v.phase !== 'play' ? `${v.took} won${v.of > 1 ? ' that round' : ''}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`
        : !v.alive ? (v.mateIn ? `You are out. ${mate} plays on for you both.` : 'You are out this round.')
          : v.mateIn ? `Stay on the island with ${mate}. Your rope sweeps the others along.`
            : `${mate ? `${mate} is out and the rope is gone. ` : ''}Stay on the island.`;
  });

  return { stop() { pad.destroy(); } };
}
