// Kick About on a phone: a stick to run and one button. Next to the ball the button kicks it the way you face;
// away from the ball it is a short dash.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Kick', hint: 'Drag to run' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const way = v.side ? 'left' : 'right', mates = Array.isArray(v.mates) ? v.mates : [];
    const [mine, theirs] = Array.isArray(v.score) ? [Number(v.score[v.side]) || 0, Number(v.score[1 - v.side]) || 0] : [0, 0];
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)} You attack the goal on the ${way}.`
      : v.phase === 'play' ? `${v.golden ? 'Golden goal: the next goal wins.' : `Kick the ball into the goal on the ${way}.`} The button kicks when you are next to the ball, and is a dash when you are not.`
        : mine === theirs ? `A draw, ${mine} all.` : `${mine > theirs ? 'Your team won' : 'The other team won'}, ${Math.max(mine, theirs)} to ${Math.min(mine, theirs)}.`;
  });

  return { stop() { pad.destroy(); } };
}
