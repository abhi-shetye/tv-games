// Boat Race on a phone: one big button, Row. Tap it on every beat of the drum on the TV.
import { buttonpad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Row'], () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates : [];
    const result = v.won === v.side ? 'Your boat won that race.' : v.won === 1 - v.side ? 'The other boat won that race.' : 'A dead heat. Both teams share it.';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)}${v.of > 1 ? ` Round ${v.round} of ${v.of}.` : ''} Tap Row on the drum beat.`
      : v.phase === 'play' ? 'Tap Row on every drum beat, all together. A tap off the beat is only a splash.'
        : `${result} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
