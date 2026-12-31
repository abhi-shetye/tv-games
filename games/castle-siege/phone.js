// Castle Siege on a phone: a slider for the angle of your catapult, and a Charge button. Hold it while the power
// swings up and down on the TV, and let go to fire.
import { h, token } from '../../kit/pieces.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  // Only up and down count: the top of the pad is the steepest aim.
  const aim = ctx.pads.slide((x, y) => ctx.send({ p: y }, true), token(ctx.me.token, ctx.me.name), 'Slide up to aim higher');
  const shot = ctx.pads.hold('Charge', (down) => ctx.send({ h: down ? 1 : 0 }), 'dash');
  ctx.root.append(h('div', { class: 'arena-pads cs-pads' }, say, aim.el, shot.el));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1) || !Array.isArray(v.bricks)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const what = v.of > 1 ? 'that round' : 'the game';
    say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])}${v.of > 1 ? ` Round ${v.round} of ${v.of}.` : ''} Your castle is on the ${v.side ? 'right' : 'left'}.`
      : v.phase === 'play' ? `Slide to aim. Hold Charge, and let go to fire. Bricks left: yours ${Number(v.bricks[v.side])}, theirs ${Number(v.bricks[1 - v.side])}.`
        : `${v.won === v.side ? `Your team took ${what}.` : v.won < 0 ? `Both teams share ${what}.` : `The other team took ${what}.`} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { aim.destroy(); shot.destroy(); } };
}
