// Snake Arena on a phone (and, through pad(), Light Trails): the pad with four ways, arrows or swipes.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

// words: { play, out, hint }
export function pad(ctx, words) {
  const ui = gamepad(ctx, { hint: words.hint, four: true }, (d) => ctx.send({ d })); // every press or swipe is a turn: the TV keeps two in line

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    ui.off(v.phase === 'play' && !v.alive);
    ui.say.textContent = v.phase === 'count' ? `${v.side == null ? '' : `${teamLine(v.side, v.mates)} `}Round ${v.round} of ${v.of}. Get ready.`
      : v.phase === 'play' ? (v.alive ? words.play : words.out)
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { ui.destroy(); } };
}

export default (ctx) => pad(ctx, { hint: 'Swipe the way to go', play: 'Turn the way you want to go. Eat the seeds.', out: 'You are out this round.' });
