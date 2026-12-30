// Snake Arena on a phone (and, through pad(), Light Trails): a stick. Push it the way you want to go.
import { gamepad } from '../../kit/gamepad.js';

// words: { play, out, hint }
export function pad(ctx, words) {
  let sent = -1, phase = '';
  const ui = gamepad(ctx, { hint: words.hint }, (x, y) => {
    if (Math.hypot(x, y) < 0.45) { sent = -1; return; } // let go: the next push is sent again, even the same way
    const d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
    if (d !== sent) { sent = d; ctx.send({ d }); }
  });

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.phase !== phase) { phase = v.phase; sent = -1; } // a new round: a stick still held the same way counts again
    ui.pad.classList.toggle('out', v.phase === 'play' && !v.alive);
    ui.say.textContent = v.phase === 'count' ? `Round ${v.round} of ${v.of}. Get ready.`
      : v.phase === 'play' ? (v.alive ? words.play : words.out)
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { ui.destroy(); } };
}

export default (ctx) => pad(ctx, { hint: 'Push the way to go', play: 'Push the stick the way you want to go. Eat the seeds.', out: 'You are out this round.' });
