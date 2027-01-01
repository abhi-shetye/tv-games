// Cat and Mice on a phone: the pad with four ways. One press or swipe and your piece keeps going that way. The line says whether
// you are the cat or a mouse this round.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { hint: 'Swipe the way to go', four: true }, (d) => ctx.send({ d }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.free);
    const round = v.of === 1 ? '' : `Round ${v.round} of ${v.of}. `;
    const cheese = `You have ${v.cheese} ${v.cheese === 1 ? 'piece' : 'pieces'} of cheese.`;
    pad.say.textContent = v.phase === 'count' ? (v.cat ? `${round}You are the cat. Catch every mouse.` : `${round}You are a mouse. ${v.catName} is the cat.`)
      : v.phase === 'play' ? (v.cat ? (v.asleep ? 'You are asleep. You wake up in a moment.' : 'You are the cat. Run, and catch every mouse.')
        : v.free ? `Eat the cheese and keep away from the cat. ${cheese}` : `The cat caught you. ${cheese}`)
        : `${v.took} won${v.of === 1 ? '' : ' that round'}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
