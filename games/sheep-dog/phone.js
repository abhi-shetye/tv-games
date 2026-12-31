// Sheep Dog on a phone: a stick to run your dog and a Bark button. The line says how many sheep your pen has.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Bark', hint: 'Drag to run' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));
  const bark = pad.button;
  let cooling = null;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool > 0) { // the TV took the bark: show the wait until the next one
      bark.setAttribute('aria-disabled', 'true');
      bark.textContent = 'Wait';
      clearTimeout(cooling);
      cooling = setTimeout(() => { bark.textContent = 'Bark'; bark.removeAttribute('aria-disabled'); }, v.cool * 1000);
    }
    const have = `Your pen has ${v.sheep} sheep.`;
    pad.say.textContent = v.phase === 'count' ? 'Find your dog. It stands in your pen, and the sign beside the pen shows your piece.'
      : v.phase === 'play' ? `Get behind the sheep and drive them into your pen. A bark makes them bolt. ${have}`
        : `${v.took} won. ${have}`;
  });

  return { stop() { clearTimeout(cooling); pad.destroy(); } };
}
