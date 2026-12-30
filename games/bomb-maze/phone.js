// Bomb Maze on a phone: a stick to walk (up, down, left, right) and a button to put a bomb down.
import { gamepad } from '../../kit/gamepad.js';

export default function start(ctx) {
  let sent = -1;
  const pad = gamepad(ctx, { button: 'Bomb', hint: 'Drag to walk' }, (x, y) => {
    const d = Math.hypot(x, y) < 0.4 ? -1 : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
    if (d !== sent) { sent = d; ctx.send({ d }); }
  }, () => ctx.send({ bomb: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    pad.say.textContent = v.phase === 'count' ? `Round ${v.round} of ${v.of}. You start in a corner.`
      : v.phase === 'play' ? (v.alive ? `Walk away after you put a bomb down. You carry ${v.max} ${v.max === 1 ? 'bomb' : 'bombs'}; a blast reaches ${v.range} squares.` : 'You are out this round.')
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
