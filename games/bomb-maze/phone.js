// Bomb Maze on a phone: a pad to walk (arrows or swipes; keep the thumb down to walk, lift to stand) and a button to put a bomb down.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Bomb', hint: 'Swipe to walk, lift to stand', four: true, hold: true }, (d) => ctx.send({ d }), () => ctx.send({ bomb: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !v.alive);
    pad.say.textContent = v.phase === 'count' ? `${v.side == null ? '' : `${teamLine(v.side, v.mates)} `}Round ${v.round} of ${v.of}. Find your piece at the edge of the grid.`
      : v.phase === 'play' ? (v.alive ? `Put a bomb down and walk away. You carry ${v.max} ${v.max === 1 ? 'bomb' : 'bombs'}; a blast reaches ${v.range} squares.` : 'You are out this round.')
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
