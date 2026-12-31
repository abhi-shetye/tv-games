// Dodge Ball on a phone: a stick to move and a Throw button. The ball goes the way the stick last pointed.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Throw', hint: 'Drag to move' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates.map(String) : [];
    const result = v.won === v.side ? 'Your team took that round.' : v.won < 0 ? 'Both teams share that round.' : 'The other team took that round.';
    pad.off(false);
    if (v.phase === 'play' && !v.ball) pad.button.setAttribute('aria-disabled', 'true'); // nothing to throw: the button dims
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)}${v.of > 1 ? ` Round ${v.round} of ${v.of}.` : ''} Stay in your half.`
      : v.phase === 'play' ? (v.out
        ? (v.ball ? 'You are out, but you have a ball. Throw it at the other team from behind.' : 'You are out. Go along the back line and pick up a ball.')
        : (v.ball ? 'You have a ball. Point the stick at the other team and throw.' : 'Walk over a ball to pick it up. Dodge the throws.'))
        : `${result} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
