// Holi on a phone: a stick to move and a Throw button. A balloon lands a few steps ahead, the way the stick last pointed.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Throw', hint: 'Drag to move' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates.map(String) : [], have = Number(v.have) || 0;
    const mine = Number(v.tiles?.[v.side]) || 0, theirs = Number(v.tiles?.[1 - v.side]) || 0;
    pad.off(false);
    if (v.phase === 'play' && !have) pad.button.setAttribute('aria-disabled', 'true'); // nothing to throw: the button dims
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)} Paint the floor in your team's colour.`
      : v.phase === 'play' ? (have ? 'Throw balloons to paint the floor. A splash slows the other team.' : 'No balloons. A new one is coming.')
        : v.won < 0 ? `A draw: ${mine} tiles each.` : `${v.won === v.side ? 'Your team won' : 'The other team won'}, ${Math.max(mine, theirs)} tiles to ${Math.min(mine, theirs)}.`;
  });

  return { stop() { pad.destroy(); } };
}
