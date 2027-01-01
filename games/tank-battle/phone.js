// Tank Battle on a phone: a stick to drive and a Fire button. The tank fires the way it points.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Fire', hint: 'Drag to drive' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ fire: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    const team = v.side == null ? '' : `${teamLine(v.side, v.mates)} `;
    const gun = v.left ? `${v.left} of ${v.mag} shots.` : 'Reloading.';
    const rule = v.ff ? ` and can hit you${team && ' and your team'}` : team && ' and pass through your own team';
    pad.say.textContent = v.phase === 'count' ? `${team}Round ${v.round} of ${v.of}. Find your tank.`
      : v.phase === 'play' ? (v.alive ? `${gun} Your tank fires the way it points. Shots bounce once${rule}.` : 'You are out this round.')
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
