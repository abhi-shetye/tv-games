// Tag on a phone: a stick to run with, and a line that always says your role in this round's game of tag.
import { gamepad } from '../../kit/gamepad.js';

const NAMES = { coal: 'Hot Coal', catch: 'Catch', freeze: 'Freeze' };

// What you are in this round, and what to do about it.
function role(v) {
  if (v.kind === 'coal') return v.out ? 'The coal burned out on you. You are out this round.' : v.it ? 'You hold the coal. Touch someone to pass it on.' : 'Keep away from the coal.';
  if (v.kind === 'catch') return !v.it ? 'Run from the catchers. The last one free wins.' : v.caught ? 'You are caught. Now you catch too.' : 'You are a catcher. Touch the others.';
  return v.it ? 'You are a catcher. Touch the runners to freeze them all.' : v.frozen ? 'You are frozen. Wait for a free runner to touch you.' : 'Run from the catchers. Touch a frozen runner to thaw them.';
}

export default function start(ctx) {
  const pad = gamepad(ctx, { hint: 'Drag to run' }, (x, y) => ctx.send({ s: [x, y] }, true));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !NAMES[v.kind]) return;
    if (v.buzz) ctx.buzz(v.buzz);
    pad.off(v.phase === 'play' && !!(v.out || v.frozen));
    pad.say.textContent = v.phase === 'count' ? `${v.of === 1 ? '' : `Round ${v.round} of ${v.of}: `}${NAMES[v.kind]}. ${role(v)}`
      : v.phase === 'play' ? role(v)
        : `${v.res || `${v.took} won${v.of === 1 ? '' : ' that round'}.`} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
