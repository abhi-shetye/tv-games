// Crowd on a phone: a stick to walk, a Point button, and a line that ticks off the lamp posts you have touched.
import { gamepad } from '../../kit/gamepad.js';

const POSTS = ['top left', 'top right', 'bottom left', 'bottom right']; // in the order of POSTS in rules.js

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Point', hint: 'Drag to walk' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    const got = Array.isArray(v.got) ? v.got : [], todo = POSTS.filter((_, i) => !got[i]);
    const news = v.miss ? 'Nobody is in front of you. ' : v.hit ? `You found ${v.hit}. ` : '';
    pad.say.textContent = v.phase === 'count' ? `${v.of === 1 ? '' : `Round ${v.round} of ${v.of}. `}You are one of the walkers. Nobody is told which: move and watch.`
      : v.phase === 'play' ? (v.alive ? `${news}Lamp posts to touch: ${todo.join(', ')}. Point only at another player.` : 'You are out this round. Watch the crowd.')
        : `${v.took} won${v.of === 1 ? '' : ' that round'}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
