// Seven Stones on a phone: a stick to move and a Throw button. A builder only needs the stick; a defender with
// the ball cannot walk, so the stick turns them and the button throws. The line says your job in every round.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Throw', hint: 'Drag to move' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates.map(String) : [];
    const job = v.builds ? 'Your team builds the pile.' : 'Your team has the ball.';
    const now = v.builds ? (v.out ? 'The ball hit you. You are out this round.' : 'Stand in the ring to build the pile. Keep clear of the ball.')
      : v.ball ? 'You have the ball. Turn with the stick and throw at a builder.'
        : 'Walk onto the ball to pick it up. Defenders stay outside the dashed line.';
    pad.off(v.phase === 'play' && !!v.out);
    if (v.phase === 'play' && !v.ball) pad.button.setAttribute('aria-disabled', 'true'); // only the player with the ball throws
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)}${v.of > 1 ? ` Round ${v.round} of ${v.of}.` : ''} ${job}`
      : v.phase === 'play' ? now
        : `${v.won === v.side ? 'Your team took that round.' : 'The other team took that round.'} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
