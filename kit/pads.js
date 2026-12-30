// Reusable phone inputs for games. Each returns { el, destroy() }.
import { h } from './pieces.js';

const SEND_MS = 33; // at most 30 stick messages a second

// A floating stick: touch anywhere in the zone and drag to steer. Arrow keys and WASD work too.
// onMove(x, y) gets values from -1 to 1 (y grows downward). `knob` is an optional element to show as the thumb,
// `hint` the few words printed in the zone.
export function stick(onMove, knob, hint = 'Drag to steer') {
  const TRAVEL = 56; // px of drag for full tilt
  const thumb = h('div', { class: 'knob' }, knob);
  const el = h('div', { class: 'stick', tabindex: '0', role: 'group', 'aria-label': 'Steering pad. Drag to move, or use the arrow keys.' },
    thumb, h('span', { class: 'hint', text: hint }));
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
    if (x || y) set(0, 0); // a new thumb starts from the middle, also when the last one was never heard to lift
    pointer = e.pointerId;
    try { el.setPointerCapture(pointer); } catch { /* the stick still works while the thumb stays in the zone */ }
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
  el.addEventListener('lostpointercapture', up); // the zone was hidden under the thumb: let go, or it stays stuck
  el.addEventListener('keydown', keydown);
  el.addEventListener('keyup', keyup);
  el.addEventListener('blur', blur);

  return { el, destroy() { clearTimeout(timer); el.remove(); } };
}

// A touchpad: the spot under your finger is the answer. onMove(x, y) gets 0 to 1 for each, from the top left.
// Arrow keys and WASD move the spot in steps. `knob` is an optional element shown at the spot.
export function slide(onMove, knob, hint = 'Slide your finger') {
  const thumb = h('div', { class: 'knob' }, knob);
  const el = h('div', { class: 'stick slide', tabindex: '0', role: 'group', 'aria-label': 'Touchpad. Slide your finger to move, or use the arrow keys.' },
    thumb, h('span', { class: 'hint', text: hint }));
  let x = 0.5, y = 0.5, sentAt = 0, timer = null, pointer = null;

  function set(nx, ny) {
    x = Math.min(1, Math.max(0, nx)); y = Math.min(1, Math.max(0, ny));
    thumb.style.left = `${x * 100}%`; thumb.style.top = `${y * 100}%`;
    const wait = SEND_MS - (performance.now() - sentAt);
    clearTimeout(timer);
    if (wait <= 0) flush();
    else timer = setTimeout(flush, wait);
  }
  function flush() {
    sentAt = performance.now();
    onMove(Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000);
  }
  function at(e) {
    const box = el.getBoundingClientRect();
    set((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
  }
  el.addEventListener('pointerdown', (e) => {
    pointer = e.pointerId;
    try { el.setPointerCapture(pointer); } catch { /* it still works while the finger stays in the zone */ }
    e.preventDefault();
    el.focus({ preventScroll: true });
    at(e);
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === pointer) at(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, (e) => { if (e.pointerId === pointer) pointer = null; });
  const KEYS = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
  el.addEventListener('keydown', (e) => {
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!k) return;
    e.preventDefault();
    set(x + k[0] * 0.08, y + k[1] * 0.08);
  });
  return { el, destroy() { clearTimeout(timer); el.remove(); } };
}

// A canvas that shows pen strokes. A stroke is a flat list [x, y, x, y, ...] with every value from 0 to 1.
// A game's TV screen uses this to show a drawing; draw() below builds the phone's drawing pad on it.
export function inkCanvas(label) {
  const el = h('canvas', { class: 'ink', role: 'img', 'aria-label': label });
  const g = el.getContext('2d');
  let strokes = [];

  function fit() { // match the pixels to the size on screen; true when that changed, which wipes the picture
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(el.clientWidth * ratio), hgt = Math.round(el.clientHeight * ratio);
    if (!w || !hgt || (w === el.width && hgt === el.height)) return false;
    el.width = w;
    el.height = hgt;
    return true;
  }
  function paint(s, from) { // paint stroke s from value index `from` to its end
    const w = el.width, hgt = el.height;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(2, w * 0.008);
    g.strokeStyle = '#1c1a16';
    g.fillStyle = '#1c1a16';
    g.beginPath();
    if (s.length === 2) { g.arc(s[0] * w, s[1] * hgt, g.lineWidth / 2, 0, Math.PI * 2); g.fill(); return; } // a dot
    const a = Math.max(0, from - 2);
    g.moveTo(s[a] * w, s[a + 1] * hgt);
    for (let i = a + 2; i < s.length; i += 2) g.lineTo(s[i] * w, s[i + 1] * hgt);
    g.stroke();
  }
  function redraw() {
    fit();
    g.clearRect(0, 0, el.width, el.height);
    for (const s of strokes) if (s.length) paint(s, 0);
  }
  addEventListener('resize', redraw);

  return {
    el,
    redraw,
    show(list) { strokes = list; redraw(); }, // show this list of strokes; it is kept by reference
    grew(s, from) { if (fit()) redraw(); else paint(s, from); }, // stroke s got new values from index `from` on
    destroy() { removeEventListener('resize', redraw); el.remove(); },
  };
}

// A drawing pad for a phone. onInk({ n, s }) gets the new points at most every 50 ms: s is [x, y, x, y, ...]
// with values from 0 to 1, and n is 1 when they start a new stroke.
// Drawing needs a finger, a pen or a mouse: there is no keyboard way to draw.
export function draw(onInk) {
  const ink = inkCanvas('Drawing area. Draw with your finger.');
  const el = ink.el;
  let strokes = [], cur = null, pointer = null, pending = [], fresh = false, timer = null, lx = 0, ly = 0;
  ink.show(strokes);

  function flush() {
    clearTimeout(timer);
    timer = null;
    while (pending.length) { onInk({ n: fresh ? 1 : 0, s: pending.splice(0, 400) }); fresh = false; }
  }
  function add(e) {
    const box = el.getBoundingClientRect();
    const unit = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
    const x = unit((e.clientX - box.left) / box.width), y = unit((e.clientY - box.top) / box.height);
    if (cur.length && Math.hypot(x - lx, y - ly) < 0.004) return; // too close to the last point to matter
    lx = x;
    ly = y;
    cur.push(x, y);
    pending.push(x, y);
    ink.grew(cur, cur.length - 2);
    timer ??= setTimeout(flush, 50);
  }
  function down(e) {
    if (pointer !== null) return;
    pointer = e.pointerId;
    try { el.setPointerCapture(pointer); } catch { /* the stroke still works while the finger stays on the pad */ }
    e.preventDefault();
    flush();
    cur = [];
    strokes.push(cur);
    fresh = true;
    add(e);
  }
  function move(e) { if (e.pointerId === pointer) add(e); }
  function up(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    cur = null;
    flush();
  }
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  return {
    el,
    // undo() and clear() return true when they changed the picture, so the game knows to tell the TV.
    undo() { if (pointer !== null || !strokes.length) return false; flush(); strokes.pop(); ink.redraw(); return true; },
    clear() { if (pointer !== null || !strokes.length) return false; flush(); strokes.length = 0; ink.redraw(); return true; },
    load(list) { clearTimeout(timer); timer = null; pending = []; pointer = null; cur = null; strokes = list; ink.show(strokes); },
    destroy() { clearTimeout(timer); ink.destroy(); },
  };
}

// A big button that fires on press (not on release), so it feels instant. Space and Enter work too.
export function press(label, onPress, cls = '') {
  const el = h('button', { class: `btn ${cls}`.trim(), type: 'button', text: label });
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.focus({ preventScroll: true }); onPress(); });
  el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); onPress(); } });
  return { el, destroy() { el.remove(); } };
}

// A big button that says when it is pressed and when it is let go: onChange(true), then onChange(false).
// Two of them can be held at once, one under each thumb. Space and Enter hold it from the keyboard.
export function hold(label, onChange, cls = '') {
  const el = h('button', { class: `btn hold ${cls}`.trim(), type: 'button', 'aria-pressed': 'false' }, label);
  let finger = null, key = false, down = false;
  function update() {
    const now = finger !== null || key;
    if (now === down) return;
    down = now;
    el.setAttribute('aria-pressed', String(down));
    onChange(down);
  }
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    finger = e.pointerId; // the newest finger counts, so a press whose end was never heard cannot leave it stuck
    try { el.setPointerCapture(finger); } catch { /* it still works while the finger stays on the button */ }
    update();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    el.addEventListener(type, (e) => { if (e.pointerId === finger) { finger = null; update(); } });
  }
  el.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); key = true; update(); } });
  el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { key = false; update(); } });
  el.addEventListener('blur', () => { key = false; update(); }); // a key let go somewhere else must not leave it held
  el.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press is a hold, not a menu
  return { el, destroy() { el.remove(); } };
}
