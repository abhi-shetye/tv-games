// Big Ball on a phone: a stick and nothing else. Walk into the big ball to push it; it needs more than one of you.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { hint: 'Drag to push' }, (x, y) => ctx.send({ s: [x, y] }, true));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const way = v.side ? 'left' : 'right', mates = Array.isArray(v.mates) ? v.mates : [];
    const [mine, theirs] = Array.isArray(v.score) ? [Number(v.score[v.side]) || 0, Number(v.score[1 - v.side]) || 0] : [0, 0];
    const how = mine === theirs ? `: the ball ended in ${v.won === v.side ? 'the other' : 'your'} half` : `, ${Math.max(mine, theirs)} to ${Math.min(mine, theirs)}`;
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)} You push the ball to the ${way}.`
      : v.phase === 'play' ? `Push the big ball over the line on the ${way}. One player alone is slow: push together.`
        : v.won === 0 || v.won === 1 ? `${v.won === v.side ? 'Your team won' : 'The other team won'}${how}.` : `A draw, ${mine} all.`;
  });

  return { stop() { pad.destroy(); } };
}
