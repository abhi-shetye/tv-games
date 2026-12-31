// Head Volley on a phone: a stick to run left and right on your team's side, and a Jump button.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Jump', hint: 'Drag left and right' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates.map(String) : [];
    const [mine, theirs] = Array.isArray(v.score) ? [Number(v.score[v.side]) || 0, Number(v.score[1 - v.side]) || 0] : [0, 0];
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)} Your head is on the ${v.side ? 'right' : 'left'}.`
      : v.phase === 'play' ? `Your team ${mine}, the other team ${theirs}. Get under the ball and head it over the net.`
        : mine === theirs ? `A draw, ${mine} all.` : `Your team ${mine > theirs ? 'won' : 'lost'}, ${Math.max(mine, theirs)} to ${Math.min(mine, theirs)}.`;
  });

  return { stop() { pad.destroy(); } };
}
