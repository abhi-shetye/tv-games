// Brick Relay on a phone: a stick to run and a Dash button. The line says what to do now.
import { teamLine } from '../../kit/teams.js';
import { dashPad, resultLine } from '../flag-dash/phone.js';

export default function start(ctx) {
  const pad = dashPad(ctx);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool) pad.cool(v.cool);
    const home = v.side ? 'right' : 'left', knock = 'Dash into a carrier of the other team to knock their brick down.';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} Your tower is on the ${home}.`
      : v.phase !== 'play' ? resultLine(v)
        : v.brick ? `You have a brick. Lay it on your tower on the ${home}.`
          : v.ready ? `Touch the pile in the middle to take a brick. ${knock}`
            : `The pile has no brick for your team just now. ${knock}`;
  });

  return { stop() { pad.destroy(); } };
}
