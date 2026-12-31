// The phone screen that the action games share: the line that says where you stand, a stick, and beside it the
// game's own button if it has one. "Move the stick" puts the stick under the other thumb, with the button under
// the first; the phone remembers the choice for every game.
import { h, token } from './pieces.js';

const STORE = 'tvg.stick'; // 'left' or 'right'

// onStick(x, y) gets -1 to 1 for each (y grows downward). button: its label; onButton() fires on press.
// four: true makes the stick a swipe pad for a game on a grid: onStick(d) then gets 0 up, 1 right, 2 down, 3 left,
// and with hold: true also -1 when the thumb lifts.
// Returns { say, pad, button } (elements; button is null without one), off(true or false) and destroy().
export function gamepad(ctx, { hint, button, four = false, hold = false } = {}, onStick, onButton) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const knob = token(ctx.me.token, ctx.me.name);
  const steer = four ? ctx.pads.dpad(onStick, { hold, knob, hint }) : ctx.pads.stick(onStick, knob, hint);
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
    swap.textContent = `Move the ${four ? 'pad' : 'stick'} to the ${right ? 'left' : 'right'}`;
  }

  // off(true): you are out, so the pad does nothing just now. It dims, and the button says so to a screen reader.
  const off = (on) => {
    pad.classList.toggle('out', on);
    if (act && on) act.el.setAttribute('aria-disabled', 'true');
    else if (act && act.el.textContent === button) act.el.removeAttribute('aria-disabled'); // not while a game shows its own wait on the button
  };
  return { say, pad, off, button: act ? act.el : null, destroy() { steer.destroy(); act?.destroy(); } };
}

// The phone screen of a game played with one or two big buttons and nothing else: the line that says where you
// stand, and the buttons side by side under it. onPress(i) gets the number of the button.
export function buttonpad(ctx, labels, onPress) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const keys = labels.map((label, i) => ctx.pads.press(label, () => onPress(i), 'dash'));
  const pad = h('div', { class: 'arena-pads keys', style: `--n:${labels.length}` }, say, keys.map((k) => k.el));
  ctx.root.append(pad);
  // off(true): the buttons do nothing just now (you are out, or home). They dim and say so to a screen reader.
  const off = (on) => {
    pad.classList.toggle('out', on);
    keys.forEach((k) => (on ? k.el.setAttribute('aria-disabled', 'true') : k.el.removeAttribute('aria-disabled')));
  };
  return { say, pad, off, destroy() { keys.forEach((k) => k.destroy()); } };
}
