// Mini Golf on a phone: one pad. Pull back on it and let go to putt, like a catapult: the ball goes the other
// way, and a longer pull is a harder putt. The TV shows the aim line while you pull. (The pad is the one of
// games/carrom/phone.js; the kit has no pull-back pad.)
import { h, token } from '../../kit/pieces.js';

const TRAVEL = 90; // px of pull for a full-power putt
const SEND_MS = 16; // ms between two aim messages, so the aim line on the TV follows the thumb
const MIN = 0.15; // a pull shorter than this (1 is a full pull) is no putt

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const knob = h('div', { class: 'knob' }, token(ctx.me.token, ctx.me.name));
  const zone = h('div', { class: 'stick', tabindex: '0', role: 'group', 'aria-label': 'Putting pad. Pull back and let go to putt. Or use the arrow keys to aim and set the power, then press Enter.' },
    knob, h('span', { class: 'hint', text: 'Pull back, then let go' }));
  const pad = h('div', { class: 'arena-pads solo' }, say, zone);
  ctx.root.append(pad);
  let v = null, pointer = null, ox = 0, oy = 0, pull = [0, 0], sentAt = 0, timer = 0, angle = 0, power = 0.5; // angle 0: to the right, where most cups are
  const can = () => !!v && v.phase === 'play' && !!v.can; // my ball lies still: I may putt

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
  function putt(dx, dy) { clearTimeout(timer); ctx.send({ shoot: [dx, dy] }); setPull(0, 0); }

  zone.addEventListener('pointerdown', (e) => {
    if (!v || v.phase !== 'play' || v.stage !== 'putt' || v.in) return; // a pull may start while the ball still rolls; it counts if the ball lies still when the thumb lets go
    pointer = e.pointerId; ox = e.clientX; oy = e.clientY;
    try { zone.setPointerCapture(pointer); } catch { /* it still works while the thumb stays on the pad */ }
    e.preventDefault();
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    setPull((e.clientX - ox) / TRAVEL, (e.clientY - oy) / TRAVEL);
    sendAim(Math.hypot(...pull) < MIN ? null : [-pull[0], -pull[1]]); // the ball goes the other way from the pull
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zone.addEventListener(type, (e) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      if (type === 'pointerup' && Math.hypot(...pull) >= MIN && can()) putt(-pull[0], -pull[1]);
      else { setPull(0, 0); sendAim(null); } // a short pull, a lost thumb or a rolling ball: no putt
    });
  }
  zone.addEventListener('keydown', (e) => { // the same with keys: left and right turn the aim, up and down set the power
    if (!can()) return;
    const key = e.key;
    if (key === 'Enter' || key === ' ') { e.preventDefault(); if (!e.repeat) putt(Math.cos(angle) * power, Math.sin(angle) * power); return; }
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
    const hole = v.holes > 1 ? `Hole ${v.hole} of ${v.holes}. ` : '', strokes = (n) => `${n} ${n === 1 ? 'stroke' : 'strokes'}`;
    pad.classList.toggle('out', !can());
    say.textContent = v.phase === 'count' ? `${hole}Find your ball.`
      : v.phase !== 'play' ? `${v.took} won. You took ${strokes(v.total)}.`
        : v.stage === 'rest' ? `You took ${v.last} on that hole, ${v.total} in all. The next hole comes now.`
          : v.in ? `In the cup in ${v.strokes}! Wait for the others.`
            : v.can ? `${hole}Pull back and let go to putt. ${strokes(v.strokes)} so far.`
              : 'Your ball rolls. You can putt when it stops.';
  });

  return { stop() { clearTimeout(timer); } };
}
