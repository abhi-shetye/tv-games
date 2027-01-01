// Reusable phone inputs for games. Each returns { el, destroy() }.
import { h } from './pieces.js';

const SEND_MS = 16; // at most 60 stick messages a second: one for every step of the game on the TV
const DEAD = 0.12; // a stick this close to its middle is at rest, so a thumb that only lies there steers nothing

// A short tick under the thumb, so a press is felt at once (Android; an iPhone has no such thing for a web page).
const tick = () => { try { navigator.vibrate?.(8); } catch { /* not allowed: no tick */ } };

// A floating stick: touch anywhere in the zone and drag to steer. Arrow keys and WASD work too.
// onMove(x, y) gets values from -1 to 1 (y grows downward). `knob` is an optional element to show as the thumb,
// `hint` the few words printed in the zone.
// The middle follows a thumb that has gone past full tilt, so the way back is never longer than the stick: a
// player who looks at the TV, not at the phone, turns round with one short move.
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
    const len = Math.hypot(x, y), k = len <= DEAD ? 0 : (len - DEAD) / (1 - DEAD) / len; // full tilt is still 1
    onMove(Math.round(x * k * 100) / 100, Math.round(y * k * 100) / 100);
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
    const dx = e.clientX - ox, dy = e.clientY - oy, far = Math.hypot(dx, dy);
    if (far > TRAVEL) { ox += dx * (1 - TRAVEL / far); oy += dy * (1 - TRAVEL / far); } // the middle follows the thumb
    set(dx / TRAVEL, dy / TRAVEL);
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

// A pad for games on a grid, where there are only four ways to go. It has two styles, and the player picks one
// (kit/gamepad.js keeps the choice):
// - arrows: the pad is four zones, split along its diagonals. The zone under the thumb is the way from the
//   moment the thumb lands, and sliding to another zone turns. Nothing waits for a swipe to end or a thumb to lift.
// - swipes: it does not matter where on the pad the thumb is, so it works without a look at the phone. Swipe a
//   short way and that is the way; swipe again, without lifting, to turn. A tap on one side turns that way too.
// Arrow keys and WASD work in both.
// onDir(d) gets 0 up, 1 right, 2 down, 3 left. With hold = true the way lasts only while the thumb is down, and
// onDir(-1) says that it lifted (walk while held, stand when let go).
// Returns { el, arrows(on), destroy() }: arrows(true or false) changes the style.
export function dpad(onDir, { hold = false, knob, hint = 'Swipe the way to go', arrows = true } = {}) {
  const SWIPE = 14; // px of travel that count as a swipe
  const LEAN = 1.25; // one axis must lead the other by this much, so a thumb near a diagonal does not flip between two ways
  const MIDDLE = 0.14; // arrows: this share of the pad round its middle is no zone, so a thumb that rests there keeps its way
  const NAMES = ['up', 'right', 'down', 'left'];
  const thumb = h('div', { class: 'knob' }, knob), words = h('span', { class: 'hint' });
  const el = h('div', { class: 'stick dpad', tabindex: '0', role: 'group' },
    NAMES.map((name) => h('span', { class: `way ${name}`, 'aria-hidden': 'true' })), thumb, words);
  let pointer = null, ax = 0, ay = 0, cur = -1, touch = -1, swiped = false, timer = null;
  const keys = [];

  function style(on) {
    arrows = on;
    el.classList.toggle('arrows', on);
    el.setAttribute('aria-label', `Direction pad. ${on ? 'Press the side of the pad for the way to go' : 'Swipe up, down, left or right'}, or use the arrow keys.`);
    words.textContent = on ? (hold ? 'Hold an arrow to walk' : 'Press the way to go') : hint;
  }
  style(arrows);

  function go(d) {
    clearTimeout(timer);
    if (d >= 0 && d !== cur) tick();
    cur = d;
    el.dataset.way = d < 0 ? '' : NAMES[d];
    onDir(d);
  }
  const wayOf = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  // arrows: the zone under the thumb, or -1 in the middle. sure: also -1 near a diagonal, for a thumb that already has a way.
  function zone(e, sure) {
    const box = el.getBoundingClientRect();
    const dx = (e.clientX - box.left) / box.width - 0.5, dy = (e.clientY - box.top) / box.height - 0.5;
    const far = Math.max(Math.abs(dx), Math.abs(dy)), near = Math.min(Math.abs(dx), Math.abs(dy));
    return far < MIDDLE || (sure && far < LEAN * near) ? -1 : wayOf(dx, dy);
  }

  el.addEventListener('pointerdown', (e) => {
    pointer = e.pointerId;
    try { el.setPointerCapture(pointer); } catch { /* it still works while the thumb stays on the pad */ }
    e.preventDefault();
    el.focus({ preventScroll: true });
    ax = e.clientX; ay = e.clientY;
    swiped = false;
    touch = arrows ? zone(e, false) : -1;
    if (touch >= 0) go(touch); // at once: the player is not kept waiting for the thumb to move or to lift
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    if (arrows) {
      const d = zone(e, touch >= 0);
      if (d >= 0 && d !== touch) { touch = d; go(d); }
      return;
    }
    const dx = e.clientX - ax, dy = e.clientY - ay, far = Math.max(Math.abs(dx), Math.abs(dy));
    if (far < SWIPE || far < LEAN * Math.min(Math.abs(dx), Math.abs(dy))) return;
    ax = e.clientX; ay = e.clientY; // the next swipe is measured from here, so a turn never needs a long way back
    swiped = true;
    const d = wayOf(dx, dy);
    if (d !== cur || !hold) go(d);
  });
  function up(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (!arrows && !swiped && e.type === 'pointerup') { // swipes: a tap, and the side of the pad it landed on is the way
      const box = el.getBoundingClientRect();
      go(wayOf(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2));
      if (hold) timer = setTimeout(() => go(-1), 160); // long enough for one step
    } else if (hold) go(-1);
    else el.dataset.way = '';
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, up);

  const KEYS = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 };
  const keyOf = (e) => KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  el.addEventListener('keydown', (e) => {
    const d = keyOf(e);
    if (d == null) return;
    e.preventDefault();
    if (keys.includes(d)) return;
    keys.push(d);
    go(d);
  });
  el.addEventListener('keyup', (e) => {
    const i = keys.indexOf(keyOf(e));
    if (i < 0) return;
    keys.splice(i, 1);
    if (hold) go(keys.length ? keys[keys.length - 1] : -1); // back to a key that is still down
    else el.dataset.way = '';
  });
  el.addEventListener('blur', () => { if (keys.length) { keys.length = 0; if (hold) go(-1); } });

  return { el, arrows: style, destroy() { clearTimeout(timer); el.remove(); } };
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
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.focus({ preventScroll: true }); if (el.getAttribute('aria-disabled') !== 'true') tick(); onPress(); });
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
