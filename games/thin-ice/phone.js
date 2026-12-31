// Thin Ice on a phone: a stick to walk with and a Leap button. A leap goes two tiles the way the stick points.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Leap', hint: 'Drag to walk' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));
  const button = pad.button;
  let waiting = null;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool) { // the TV took a leap: show the wait until the next one
      button.setAttribute('aria-disabled', 'true');
      button.textContent = 'Wait';
      clearTimeout(waiting);
      waiting = setTimeout(() => { button.textContent = 'Leap'; if (!pad.pad.classList.contains('out')) button.removeAttribute('aria-disabled'); }, v.cool * 1000);
    }
    const many = v.of > 1; // one round only: its number is left out
    pad.off(v.phase === 'play' && !v.dry);
    pad.say.textContent = v.phase === 'count' ? `${many ? `Round ${v.round} of ${v.of}. ` : ''}Find your piece.`
      : v.phase === 'play' ? (v.dry ? 'Keep moving: the ice cracks under you. Leap jumps two tiles, over a hole.' : `You fell in. You are out${many ? ' this round' : ''}.`)
        : `${v.took} won${many ? ' that round' : ''}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { clearTimeout(waiting); pad.destroy(); } };
}
