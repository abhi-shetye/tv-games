// The phone screen that the action games share: the line that says where you stand, a stick, and beside it the
// game's own button if it has one. "Move the stick" puts the stick under the other thumb, with the button under
// the first; the phone remembers the choice for every game.
import { h, token } from './pieces.js';

const STORE = 'tvg.stick'; // 'left' or 'right'

// onStick(x, y) gets -1 to 1 for each (y grows downward). button: its label; onButton() fires on press.
// Returns { say, pad, button } (elements; button is null without one) and destroy().
export function gamepad(ctx, { hint, button } = {}, onStick, onButton) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const steer = ctx.pads.stick(onStick, token(ctx.me.token, ctx.me.name), hint);
  const act = button ? ctx.pads.press(button, onButton, 'dash') : null;
  const swap = act && h('button', { class: 'btn quiet side', type: 'button', onclick: () => place(!right) });
  const pad = h('div', { class: `arena-pads${act ? '' : ' solo'}` }, say, steer.el, act?.el, swap);
  ctx.root.append(pad);
  let right = false;
  try { right = localStorage.getItem(STORE) === 'right'; } catch { /* private mode: the stick starts on the left */ }
  if (act) place(right);

  function place(onRight) {
    right = onRight;
    try { localStorage.setItem(STORE, right ? 'right' : 'left'); } catch { /* private mode: the choice lasts for this game */ }
    pad.classList.toggle('flip', right);
    pad.insertBefore(right ? act.el : steer.el, right ? steer.el : act.el); // Tab goes through them as they stand on screen
    swap.textContent = `Move the stick to the ${right ? 'left' : 'right'}`;
  }

  return { say, pad, button: act ? act.el : null, destroy() { steer.destroy(); act?.destroy(); } };
}
