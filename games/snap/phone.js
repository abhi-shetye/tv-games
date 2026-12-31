// Snap on a phone: one very large button. The cards are on the TV alone.
import { buttonpad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Snap'], () => ctx.send({ snap: 1 }));
  const HOW = 'Tap Snap when the top two cards on the TV have the same rank.';
  let thaw = 0;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Number.isFinite(v.pts)) return;
    const pts = `You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
    clearTimeout(thaw);
    pad.off(v.frozen > 0); // a wrong snap freezes the button for a moment
    if (v.frozen > 0) thaw = setTimeout(() => { pad.off(false); pad.say.textContent = `${HOW} ${pts}`; }, v.frozen);
    pad.say.textContent = `${typeof v.say === 'string' ? v.say : HOW} ${pts}`;
    if (v.buzz > 0) ctx.buzz(v.buzz);
  });

  return { stop() { clearTimeout(thaw); pad.destroy(); } };
}
