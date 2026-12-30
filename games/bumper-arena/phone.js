// Bumper Arena on a phone: one line that says where you stand, a steering pad and a dash button. The stick sits
// under the left thumb or the right one, with the dash under the other: the player chooses.
import { h, token } from '../../kit/pieces.js';

const STORE = 'tvg.stick'; // 'left' or 'right': this phone remembers which side its player wants the stick on

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const steer = ctx.pads.stick((x, y) => ctx.send({ s: [x, y] }), token(ctx.me.token, ctx.me.name));
  const dash = ctx.pads.press('Dash', () => ctx.send({ dash: 1 }), 'dash');
  const swap = h('button', { class: 'btn quiet side', type: 'button', onclick: () => place(!right) });
  const pad = h('div', { class: 'arena-pads' }, say, steer.el, dash.el, swap);
  ctx.root.append(pad);
  let cooling = null, right = false;
  try { right = localStorage.getItem(STORE) === 'right'; } catch { /* private mode: the stick starts on the left */ }
  place(right);

  function place(onRight) {
    right = onRight;
    try { localStorage.setItem(STORE, right ? 'right' : 'left'); } catch { /* private mode: the choice lasts for this game */ }
    pad.classList.toggle('flip', right);
    pad.insertBefore(right ? dash.el : steer.el, right ? steer.el : dash.el); // Tab goes through them as they stand on screen
    swap.textContent = `Move the stick to the ${right ? 'left' : 'right'}`;
  }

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
