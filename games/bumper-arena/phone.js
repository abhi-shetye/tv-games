// Bumper Arena on a phone: a steering pad, a dash button and one line that says where you stand.
import { h, token } from '../../kit/pieces.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const steer = ctx.pads.stick((x, y) => ctx.send({ s: [x, y] }), token(ctx.me.token, ctx.me.name));
  const dash = ctx.pads.press('Dash', () => ctx.send({ dash: 1 }), 'dash');
  const pad = h('div', { class: 'arena-pads' }, steer.el, dash.el);
  ctx.root.append(say, pad);
  let cooling = null;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool) { // the TV accepted a dash: show the wait until the next one
      dash.el.setAttribute('aria-disabled', 'true');
      dash.el.textContent = 'Wait';
      clearTimeout(cooling);
      cooling = setTimeout(() => { dash.el.removeAttribute('aria-disabled'); dash.el.textContent = 'Dash'; }, v.cool * 1000);
    }
    pad.classList.toggle('out', !v.alive && v.phase === 'play');
    const score = ` You have ${v.wins} of ${v.target}.`;
    say.textContent = v.phase === 'count' ? `Round ${v.round}. Get ready.`
      : v.phase === 'play' ? (v.alive ? `Round ${v.round}. Stay on the island.` : 'You are out this round.')
      : v.won ? `You take the round!${score}`
      : v.winner ? `${v.winner} takes the round.${score}` : `Nobody takes the round.${score}`;
  });

  return { stop() { clearTimeout(cooling); steer.destroy(); dash.destroy(); } };
}
