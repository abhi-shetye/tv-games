// Flag Dash on a phone: a stick to run and a Dash button. The line says what to do now.
// Chor Police and Brick Relay use the pad and the last line of this file (dashPad, resultLine).
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

// A stick and a Dash button. cool(seconds): the TV took a dash, so the button says "Wait" until the next one.
export function dashPad(ctx) {
  const pad = gamepad(ctx, { button: 'Dash', hint: 'Drag to run' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));
  let timer = null;
  function cool(seconds) {
    pad.button.setAttribute('aria-disabled', 'true');
    pad.button.textContent = 'Wait';
    clearTimeout(timer);
    timer = setTimeout(() => {
      pad.button.textContent = 'Dash';
      if (!pad.pad.classList.contains('out')) pad.button.removeAttribute('aria-disabled');
    }, Math.min(10, Number(seconds) || 0) * 1000);
  }
  return { say: pad.say, off: pad.off, cool, destroy() { clearTimeout(timer); pad.destroy(); } };
}

// After the match: who won, and the score. v.score is [cream, red].
export function resultLine(v) {
  const [mine, theirs] = Array.isArray(v.score) ? [Number(v.score[v.side]) || 0, Number(v.score[1 - v.side]) || 0] : [0, 0];
  return mine === theirs ? `A draw, ${mine} all.` : `${mine > theirs ? 'Your team won' : 'The other team won'}, ${Math.max(mine, theirs)} to ${Math.min(mine, theirs)}.`;
}

export default function start(ctx) {
  const pad = dashPad(ctx);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool) pad.cool(v.cool);
    pad.off(v.phase === 'play' && !!v.held);
    const home = v.side ? 'right' : 'left';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} Your base is on the ${home}.`
      : v.phase !== 'play' ? resultLine(v)
        : v.held ? 'Tagged! You stand at your base for a moment.'
          : v.flag ? `You have the flag! Run to your base on the ${home}.`
            : 'Take the flag from the other base and bring it home. In their half a touch sends you back.';
  });

  return { stop() { pad.destroy(); } };
}
