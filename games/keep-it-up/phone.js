// Keep It Up on a phone: a touchpad. Your hand on the TV goes left and right with your finger.
import { h, token } from '../../kit/pieces.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const zone = ctx.pads.slide((x) => ctx.send({ p: x }, true), token(ctx.me.token, ctx.me.name), 'Slide left and right');
  ctx.root.append(h('div', { class: 'arena-pads solo kiu-pad' }, say, zone.el));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    const text = v.phase === 'count' ? 'Find your hand at the bottom of the screen. Slide your finger to move it. It rests for a second after a bounce.'
      : v.phase === 'play' ? `Slide your hand under the balloons to keep them up. The room has ${v.lives} ${v.lives === 1 ? 'life' : 'lives'} left.`
        : `The room made ${v.room} ${v.room === 1 ? 'bounce' : 'bounces'}${v.record ? ', a new best for this TV' : ''}. ${v.mine === 1 ? 'One was' : `${v.mine} were`} yours.`;
    if (say.textContent !== text) say.textContent = text; // every bounce sends the view again: say a line only when it is new
  });

  return { stop() { zone.destroy(); } };
}
