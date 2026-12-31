// Hold the Hill on a phone: a stick to move and a Dash button that shoves. The button shows the wait after a dash.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Dash', hint: 'Drag to move' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));
  const dash = pad.button;
  let cooling = null;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool) { // the TV took the dash: show the wait until the next one
      dash.setAttribute('aria-disabled', 'true');
      dash.textContent = 'Wait';
      clearTimeout(cooling);
      cooling = setTimeout(() => { dash.textContent = 'Dash'; dash.removeAttribute('aria-disabled'); }, v.cool * 1000);
    }
    const score = Array.isArray(v.score) ? v.score : [0, 0];
    const result = v.won === v.side ? 'Your team won' : v.won < 0 ? 'A draw' : 'The other team won';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} Find your piece.`
      : v.phase === 'play' ? 'Stand in a circle to hold it: more of you than of them. Dash shoves them out.'
        : `${result}, ${Number(score[v.side]) || 0} to ${Number(score[1 - v.side]) || 0}.`;
  });

  return { stop() { clearTimeout(cooling); pad.destroy(); } };
}
