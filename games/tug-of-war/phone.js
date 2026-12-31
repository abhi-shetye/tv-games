// Tug of War on a phone: two big buttons, one for each hand. Tap them in turn to pull.
import { buttonpad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

const SIDES = ['LEFT', 'RIGHT'];

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Left hand', 'Right hand'], (i) => ctx.send({ h: i }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const pull = `You pull ${SIDES[v.side]}.`; // the Cream team pulls left and the Red team right: the way the flag must go
    const result = v.won === v.side ? 'Your team took that round.' : v.won < 0 ? 'The flag is dead centre. Both teams share that round.' : 'The other team took that round.';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} ${pull} Round ${v.round} of ${v.of}.`
      : v.phase === 'play' ? `${pull} Tap Left hand, Right hand, in turn. The same hand twice slips.`
        : `${result} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
