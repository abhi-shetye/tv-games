// Reusable phone inputs for games. Each returns { el, destroy() }.
import { h } from './pieces.js';

const SEND_MS = 33; // at most 30 stick messages a second

// A floating stick: touch anywhere in the zone and drag to steer. Arrow keys and WASD work too.
// onMove(x, y) gets values from -1 to 1 (y grows downward). `knob` is an optional element to show as the thumb.
export function stick(onMove, knob) {
  const TRAVEL = 56; // px of drag for full tilt
  const thumb = h('div', { class: 'knob' }, knob);
  const el = h('div', { class: 'stick', tabindex: '0', role: 'group', 'aria-label': 'Steering pad. Drag to move, or use the arrow keys.' },
    thumb, h('span', { class: 'hint', text: 'Drag to steer' }));
  let pointer = null, ox = 0, oy = 0, x = 0, y = 0, sentAt = 0, timer = null;
  const keys = new Set();

  function set(nx, ny) {
    const len = Math.hypot(nx, ny);
    if (len > 1) { nx /= len; ny /= len; }
    x = nx; y = ny;
    thumb.style.transform = `translate(${x * TRAVEL}px, ${y * TRAVEL}px)`;
    const wait = SEND_MS - (performance.now() - sentAt);
    clearTimeout(timer);
    if (wait <= 0 || (x === 0 && y === 0)) flush();
    else timer = setTimeout(flush, wait);
  }
  function flush() {
    sentAt = performance.now();
    onMove(Math.round(x * 100) / 100, Math.round(y * 100) / 100);
  }

  function down(e) {
    if (pointer !== null) return;
    pointer = e.pointerId;
    el.setPointerCapture?.(pointer);
    ox = e.clientX; oy = e.clientY;
    e.preventDefault();
  }
  function move(e) {
    if (e.pointerId !== pointer) return;
    set((e.clientX - ox) / TRAVEL, (e.clientY - oy) / TRAVEL);
  }
  function up(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    set(0, 0);
  }

  const DIRS = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
  function fromKeys() {
    let kx = 0, ky = 0;
    for (const k of keys) { kx += DIRS[k][0]; ky += DIRS[k][1]; }
    set(Math.sign(kx), Math.sign(ky));
  }
  function keydown(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!DIRS[k]) return;
    e.preventDefault();
    if (!keys.has(k)) { keys.add(k); fromKeys(); }
  }
  function keyup(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (keys.delete(k)) fromKeys();
  }
  function blur() { if (keys.size) { keys.clear(); set(0, 0); } }

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', keydown);
  el.addEventListener('keyup', keyup);
  el.addEventListener('blur', blur);

  return { el, destroy() { clearTimeout(timer); el.remove(); } };
}

// A big button that fires on press (not on release), so it feels instant. Space and Enter work too.
export function press(label, onPress, cls = '') {
  const el = h('button', { class: `btn ${cls}`.trim(), type: 'button', text: label });
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.focus(); onPress(); });
  el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); onPress(); } });
  return { el, destroy() { el.remove(); } };
}
