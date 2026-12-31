// Tin Can Alley on a phone: a touchpad that is the whole stall (your crosshair goes where your finger is) and a
// Shoot button under the other thumb.
import { h, token } from '../../kit/pieces.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const zone = ctx.pads.slide((x, y) => ctx.send({ p: [x, y] }, true), token(ctx.me.token, ctx.me.name), 'Slide to aim');
  const fire = ctx.pads.press('Shoot', () => ctx.send({ a: 1 }), 'dash');
  // The touchpad goes under the thumb the player chose for the stick in the other games (kit/gamepad.js keeps it).
  let right = false;
  try { right = localStorage.getItem('tvg.stick') === 'right'; } catch { /* private mode: the touchpad is on the left */ }
  ctx.root.append(h('div', { class: `arena-pads tca${right ? ' flip' : ''}` }, say, right ? [fire.el, zone.el] : [zone.el, fire.el])); // .tca: upright, the touchpad runs the whole width (kit/ui.css)

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || typeof v.phase !== 'string') return;
    if (v.buzz) ctx.buzz(v.buzz);
    say.textContent = v.phase === 'count' ? `${v.of === 1 ? '' : `Round ${v.round} of ${v.of}. `}Find your crosshair.`
      : v.phase === 'play' ? `Slide to aim, then tap Shoot. The star can is 3; the cat costs 2. You have ${v.score} this round.`
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { zone.destroy(); fire.destroy(); } };
}
