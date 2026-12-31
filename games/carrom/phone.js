// Carrom on a phone: a slider puts the striker on the base line; on the pad you pull back and let go to shoot,
// like a catapult. The TV shows where the shot will go while you pull.
import { h, token } from '../../kit/pieces.js';

const TRAVEL = 90; // px of pull for a full-power shot
const SEND_MS = 16; // the aim line on the TV follows the thumb

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const slider = h('input', { type: 'range', id: 'cr-x', min: '0', max: '100', value: '50', 'data-f': 'x' });
  const knob = h('div', { class: 'knob' }, token(ctx.me.token, ctx.me.name));
  const pad = h('div', { class: 'stick cr-pull', tabindex: '0', role: 'group', 'data-f': 'pull', 'aria-label': 'Shooting pad. Pull back and let go to shoot. Or use the arrow keys to aim and set the power, then press Enter.' },
    knob, h('span', { class: 'hint', text: 'Pull back, then let go' }));
  const controls = h('div', { class: 'cr-controls' }, h('label', { for: 'cr-x', text: 'Striker: slide it along the base line' }), slider, pad);
  const tip = h('p', { class: 'fine' });
  ctx.root.append(say, controls, tip);
  let v = null, pointer = null, ox = 0, oy = 0, pull = [0, 0], sentAt = 0, timer = 0, angle = -Math.PI / 2, power = 0.6;
  const mine = () => v && v.turn === ctx.me.id && v.phase === 'aim';

  function sendAim(aim) {
    clearTimeout(timer);
    const go = () => { sentAt = performance.now(); ctx.send({ aim }, true); }; // an aim is replaced by the next one
    if (aim === null || performance.now() - sentAt >= SEND_MS) go(); else timer = setTimeout(go, SEND_MS);
  }
  function setPull(x, y) {
    const len = Math.hypot(x, y);
    pull = len > 1 ? [x / len, y / len] : [x, y];
    knob.style.transform = `translate(${pull[0] * TRAVEL * 0.6}px, ${pull[1] * TRAVEL * 0.6}px)`;
  }
  function shoot(dx, dy) { clearTimeout(timer); ctx.send({ shoot: [dx, dy] }); setPull(0, 0); }

  slider.addEventListener('input', () => { if (mine()) ctx.send({ x: Number(slider.value) / 100 }); });
  pad.addEventListener('pointerdown', (e) => {
    if (!mine()) return;
    pointer = e.pointerId; ox = e.clientX; oy = e.clientY;
    try { pad.setPointerCapture(pointer); } catch { /* it still works while the finger stays on the pad */ }
    e.preventDefault();
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    setPull((e.clientX - ox) / TRAVEL, (e.clientY - oy) / TRAVEL);
    sendAim(Math.hypot(...pull) < 0.15 ? null : [-pull[0], -pull[1]]); // the shot goes the other way from the pull
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(type, (e) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      if (type === 'pointerup' && Math.hypot(...pull) >= 0.15 && mine()) shoot(-pull[0], -pull[1]);
      else { setPull(0, 0); sendAim(null); } // a short pull, or a lost finger, is no shot
    });
  }
  pad.addEventListener('keydown', (e) => { // the same with keys: left and right turn the aim, up and down set the power
    if (!mine()) return;
    const key = e.key;
    if (key === 'Enter' || key === ' ') { e.preventDefault(); shoot(Math.cos(angle) * power, Math.sin(angle) * power); return; }
    if (key === 'ArrowLeft') angle -= Math.PI / 45; else if (key === 'ArrowRight') angle += Math.PI / 45;
    else if (key === 'ArrowUp') power = Math.min(1, power + 0.1); else if (key === 'ArrowDown') power = Math.max(0.2, power - 0.1);
    else return;
    e.preventDefault();
    sendAim([Math.cos(angle) * power, Math.sin(angle) * power]);
  });

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || typeof msg.phase !== 'string') return;
    if (msg.buzz) ctx.buzz(msg.buzz);
    v = msg;
    const me = mine();
    controls.hidden = !me;
    if (me && document.activeElement !== slider) slider.value = String(Math.round(v.x * 100));
    say.textContent = !me ? v.line : v.blocked ? 'A coin is in the way. Slide the striker along.' : 'Your shot. Place the striker, then pull back on the pad and let go.';
    tip.textContent = `You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}${v.phase === 'over' ? '.' : ` and ${v.left} ${v.left === 1 ? 'turn' : 'turns'} left.`}`;
  });

  return { stop() { clearTimeout(timer); } };
}
