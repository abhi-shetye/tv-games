// Small shared pieces for the TV and the phones: a DOM builder and the players' tokens.

const NS = 'http://www.w3.org/2000/svg';
const CREAM = '#f6efdd', INK = '#1c1a16';

// Eight muted colours of equal lightness, times two shapes = 16 pieces.
// Colour never works alone: every piece also has a shape and the player's initial.
export const COLOURS = [
  ['brick', '#b4553d'], ['teal', '#2c8676'], ['ochre', '#a97b1f'], ['plum', '#8c5c9e'],
  ['moss', '#6b8a35'], ['slate', '#4d79a9'], ['rose', '#b65b7f'], ['umber', '#8b6b52'],
];

export function tokenInfo(n) {
  const [colour, hex] = COLOURS[((n % 8) + 8) % 8];
  const shape = n < 8 ? 'disc' : 'tile';
  return { hex, shape, label: `${colour} ${shape}` };
}

export const initialOf = (name) => ([...String(name || '?').trim()][0] || '?').toUpperCase();

// h('button', { class: 'btn', onclick: fn }, 'Join'). Strings become text nodes, never HTML.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

function svg(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

// A player's piece. Decorative by default (the name sits next to it); pass alone = true where it stands by itself.
export function token(n, name, alone = false) {
  const { hex, shape, label } = tokenInfo(n);
  const root = svg('svg', { viewBox: '0 0 100 100', class: 'token' });
  if (alone) { root.setAttribute('role', 'img'); root.setAttribute('aria-label', name ? `${name}, ${label}` : label); }
  else root.setAttribute('aria-hidden', 'true');
  if (shape === 'disc') {
    root.append(svg('circle', { cx: 50, cy: 50, r: 46, fill: hex, stroke: CREAM, 'stroke-width': 4 }));
    root.append(svg('circle', { cx: 50, cy: 50, r: 28, fill: CREAM }));
  } else {
    root.append(svg('rect', { x: 6, y: 6, width: 88, height: 88, rx: 16, fill: hex, stroke: CREAM, 'stroke-width': 4 }));
    root.append(svg('rect', { x: 24, y: 24, width: 52, height: 52, rx: 8, fill: CREAM }));
  }
  if (name != null) {
    const t = svg('text', { x: 50, y: 52, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': '"Alfa Slab One", Georgia, serif', 'font-size': 36, fill: INK });
    t.textContent = initialOf(name);
    root.append(t);
  }
  return root;
}

// Rebuild a region only when its data changed, and keep open <details> and keyboard focus across the rebuild.
export function patch(el, key, build) {
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const open = [...el.querySelectorAll('details[open][data-k]')].map((d) => d.dataset.k);
  const focus = el.contains(document.activeElement) ? document.activeElement.dataset.f : null;
  el.replaceChildren(...[].concat(build()).flat(Infinity).filter(Boolean));
  for (const k of open) el.querySelector(`details[data-k="${CSS.escape(k)}"]`)?.setAttribute('open', '');
  if (focus) el.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus();
}

// tv.html?quick makes games play short (fewer rounds, shorter clocks). test/table.html uses it.
export const QUICK = typeof location !== 'undefined' && new URLSearchParams(location.search).has('quick');

export const places = (i) => ['1st', '2nd', '3rd'][i] ?? `${i + 1}th`;

// One row of a game's player list on the TV (<ol class="roster">): piece, name, a short tag and a number.
// now = true marks the player whose turn it is.
export function rosterRow(p, { tag = '', pts = '', now = false } = {}) {
  return h('li', { class: [now && 'now', p.away && 'away'].filter(Boolean).join(' ') || null },
    token(p.token, p.name), h('span', { class: 'name', text: p.name }),
    h('span', { class: 'tag', text: [tag, p.away && 'Away'].filter(Boolean).join(' · ') }),
    h('span', { class: 'pts', text: String(pts) }));
}

// A countdown in whole seconds. set(ms) starts it, set(0) clears it, stop() ends it for good.
// It is decoration (hidden from screen readers): also say the time limit in words.
export function countdown(onSecond) {
  const el = h('p', { class: 'clock', 'aria-hidden': 'true' });
  let until = 0, shown = '';
  const timer = setInterval(() => {
    const left = until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : null;
    const text = left == null ? '' : String(left);
    if (text === shown) return;
    shown = text;
    el.textContent = text;
    if (left != null) onSecond?.(left);
  }, 200);
  return { el, set(ms) { until = ms > 0 ? Date.now() + ms : 0; }, stop() { clearInterval(timer); } };
}
