// Gully Cricket on a phone: one big button. Tap Swing as the ball reaches the bat on the TV, once a ball.
import { buttonpad } from '../../kit/gamepad.js';

const MADE = { 6: 'Six!', 4: 'Four!', 2: 'Two runs.', 1: 'One run.', caught: 'Caught out.', bowled: 'Bowled.', miss: 'You missed.', left: 'You left it.' };

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Swing'], () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    const runs = `${v.runs} ${v.runs === 1 ? 'run' : 'runs'}`, lost = v.last === 'caught' || v.last === 'bowled';
    pad.off(v.phase === 'play' && (!v.left || v.last != null)); // one swing a ball, and none when the innings is over
    pad.say.textContent = v.phase === 'count' ? 'Find your piece under the pitch. Tap Swing as the ball reaches the bat.'
      : v.phase !== 'play' ? `${v.took} won. You made ${runs}.`
        : MADE[v.last] ? `${MADE[v.last]} ${lost ? (v.left ? `You have ${v.left} ${v.left === 1 ? 'wicket' : 'wickets'} left.` : `Your innings is over with ${runs}.`) : `You have ${runs}.`}`
          : !v.left ? `Your innings is over. You made ${runs}.`
            : `Ball ${v.n} of ${v.balls} is ${v.stumps ? 'on the stumps. Swing as it reaches the bat, or you are bowled.' : 'wide. Swing as it reaches the bat, or leave it.'}`;
  });

  return { stop() { pad.destroy(); } };
}
