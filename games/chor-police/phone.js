// Chor Police on a phone: a stick to run and a Dash button. The line says your role in this half and what to do.
import { teamLine } from '../../kit/teams.js';
import { dashPad, resultLine } from '../flag-dash/phone.js';

export default function start(ctx) {
  const pad = dashPad(ctx);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool) pad.cool(v.cool);
    pad.off(v.phase === 'play' && !!(v.jailed || v.rest));
    const home = v.side ? 'right' : 'left';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} You are ${v.robber ? 'a robber' : 'police'} first.`
      : v.phase !== 'play' ? resultLine(v)
        : v.rest ? `Half time. Now you are ${v.robber ? `a robber. Your hideout is on the ${home}.` : 'police.'}`
          : !v.robber ? 'You are police. Touch the robbers to send them to jail. You cannot go into their hideout or the bank\'s yard.'
            : v.jailed ? 'You are in jail. A robber who touches the jail lets you out.'
              : v.bag ? `You have a bag. Run to your hideout on the ${home}.`
                : 'You are a robber. Touch the bank to take a bag, or touch the jail to let your team out.';
  });

  return { stop() { pad.destroy(); } };
}
