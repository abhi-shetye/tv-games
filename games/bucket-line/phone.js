// Bucket Line on a phone: one big button, Pass. Tap it while the bucket is over your piece on the TV.
import { buttonpad } from '../../kit/gamepad.js';
import { places } from '../../kit/pieces.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Pass'], () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates : [];
    const spot = v.line > 1 && v.spot >= 1 ? `You are ${places(v.spot - 1)} of ${v.line} in the line from the well.` : 'You are the whole line.';
    const result = v.won === v.side ? 'Your team won that round.' : v.won === 1 - v.side ? 'The other team won that round.' : 'The tanks are level. Both teams share that round.';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)}${v.of > 1 ? ` Round ${v.round} of ${v.of}.` : ''} ${spot}`
      : v.phase === 'play' ? `${spot} Tap Pass when the bucket is over your piece. Too early or too late spills it.`
        : `${result} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
