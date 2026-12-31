// Reflex on a phone: one very large button. Tap it when the TV gives the signal, and not before.
import { places } from '../../kit/pieces.js';
import { buttonpad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Tap'], () => ctx.send({ tap: 1 }));
  let buzzed = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || typeof v.phase !== 'string') return;
    const open = v.phase === 'wait' && !v.early && v.ms == null; // the round is on and you have not tapped
    const pts = `You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
    pad.off(!open);
    pad.say.textContent = open ? 'Wait for the signal on the TV.'
      : v.phase === 'ready' ? 'Get ready. Tap when the TV says TAP, and not before.'
      : v.phase === 'wait' ? (v.early ? 'Too soon! You are last this round.' : `${v.ms} ms. Wait for the others.`)
      : v.phase !== 'show' ? `That was the last round. ${pts}`
      : v.early ? `Too soon! You are last this round. ${pts}`
      : v.ms == null ? `You did not tap. ${places(v.place - 1)} of ${v.n}. ${pts}`
      : `${places(v.place - 1)} of ${v.n}. ${v.ms} ms. ${pts}`;

    // One buzz for a false start, the moment it happens, and one for the result.
    const key = `${v.round}:${v.phase === 'show' ? 'show' : v.early ? 'soon' : ''}`;
    if (key !== buzzed && (v.phase === 'show' || v.early)) { buzzed = key; ctx.buzz(v.early ? 200 : 60); }
  });

  return { stop() { pad.destroy(); } };
}
