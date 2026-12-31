// Three-Legged Race on a phone: one big button, Step. You are one leg of your pair's runner and your partner is
// the other: step in turn.
import { buttonpad } from '../../kit/gamepad.js';

const LEGS = ['left', 'right'];

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Step'], () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.leg !== 0 && v.leg !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mate = typeof v.mate === 'string' ? v.mate : '';
    const pair = v.alone ? (mate ? `${mate} is away, so you step for both legs.` : 'You run alone and step for both legs.')
      : `You are the ${LEGS[v.leg]} leg and ${mate} is the ${LEGS[1 - v.leg]} leg.`;
    pad.off(v.phase === 'play' && !!v.home);
    pad.say.textContent = v.phase === 'count' ? `${v.of > 1 ? `Round ${v.round} of ${v.of}. ` : ''}${pair}${v.alone ? '' : v.leg ? ` ${mate} steps first.` : ' You step first.'}`
      : v.phase === 'play' ? (v.home ? 'You are home!' : v.alone ? `${pair} Tap Step.` : `${pair} Step in turn: left, right, left. A step out of turn, or too fast, is a stumble.`)
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
