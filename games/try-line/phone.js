// Try Line on a phone: a stick to run and one button. With the ball the button passes it the way you point;
// without it the button is a short dash. The line says who has the ball and what to do.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Dash', hint: 'Drag to run' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const way = v.side ? 'left' : 'right', mates = Array.isArray(v.mates) ? v.mates : [];
    const [mine, theirs] = Array.isArray(v.score) ? [Number(v.score[v.side]) || 0, Number(v.score[1 - v.side]) || 0] : [0, 0];
    pad.button.textContent = v.has ? 'Pass' : 'Dash';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)} ${v.has ? 'You start with the ball: carry it' : 'Your team carries the ball'} over the line on the ${way}.`
      : v.phase === 'play' ? (v.has ? `You have the ball. Carry it over the line on the ${way}. The button passes the way you point.`
        : v.team === v.side ? 'Your team has the ball. Get free for a pass. The button is a dash.'
          : v.team === 1 - v.side ? 'Touch the player with the ball to take it. The button is a dash.' : 'The ball is loose. Touch it to take it.')
        : mine === theirs ? `A draw, ${mine} all.` : `${mine > theirs ? 'Your team won' : 'The other team won'}, ${Math.max(mine, theirs)} to ${Math.min(mine, theirs)}.`;
  });

  return { stop() { pad.destroy(); } };
}
