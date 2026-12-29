// The phone side of the example game. It draws what the TV sends and reports what the player does.
import { h } from '../../kit/pieces.js';

export default function start(ctx) {
  // ctx.me: { id, name, token }  ctx.root: your part of the phone page  ctx.pads: ready-made inputs  ctx.buzz(ms)
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Tap as fast as you can.' });
  const tap = ctx.pads.press('Tap', () => ctx.send({ tap: 1 }), 'wide');
  ctx.root.append(say, tap.el);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    say.textContent = `${v.taps} of ${v.goal}`;
  });

  return { stop() { tap.destroy(); } };
}
