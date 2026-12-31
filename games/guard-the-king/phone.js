// Guard the King on a phone: a stick to move and, for a guard, a Dash button that shoves. The line says whether
// you are the king or whose guard you are.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Dash', hint: 'Drag to move' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));
  const dash = pad.button;
  let cooling = null, king = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    king = v.role === 'king';
    if (v.cool) { // the TV took the dash: show the wait until the next one
      dash.textContent = 'Wait';
      clearTimeout(cooling);
      cooling = setTimeout(() => { dash.textContent = 'Dash'; if (!king) dash.removeAttribute('aria-disabled'); }, v.cool * 1000);
    }
    if (king || dash.textContent === 'Wait') dash.setAttribute('aria-disabled', 'true'); // a king has no dash
    else dash.removeAttribute('aria-disabled');

    const mine = String(v.king ?? ''), their = String(v.their ?? '');
    const who = v.role === 'king' ? 'You are the king.' : v.role === 'both' ? 'You are the king, and your own guard.' : `You guard ${mine}.`;
    const job = v.role === 'king' ? 'Keep away from their guards.' : v.role === 'both' ? `Touch their king, ${their}, and keep away from their guards.` : `Touch their king, ${their}. Dash shoves.`;
    const result = v.won === v.side ? 'Your team took that round.' : v.won < 0 ? 'That round is shared.' : 'The other team took that round.';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} ${who}${v.of > 1 ? ` Round ${v.round} of ${v.of}.` : ''}`
      : v.phase === 'play' ? `${who} ${job}` : `${result} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { clearTimeout(cooling); pad.destroy(); } };
}
