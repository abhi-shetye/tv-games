// A quick accessibility check of the screen that is showing. In the browser console of any page of the site:
//   (await import('/test/audit.js')).audit()                     this page
//   (await import('/test/audit.js')).audit(frame.contentDocument)   one controller inside test/phones.html
// It reports what a script can see: headings, names, target sizes, contrast and sideways scroll.
// It does not replace a run with the keyboard or a screen reader.

let pen; // made on first use: node --test also loads this file, and it has no document
function rgba(css) { // any CSS colour -> [r, g, b, alpha]
  pen ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = css;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}
const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)];
function lum(c) {
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const FELT = [35, 92, 69]; // the lightest part of the board's felt: the hardest ground for its cream text
const HIT = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

export function audit(doc = document, { minTarget = 48 } = {}) {
  const win = doc.defaultView, root = doc.documentElement, fails = [];
  const css = (el) => win.getComputedStyle(el);
  const shown = (el) => el.getClientRects().length > 0 && css(el).visibility !== 'hidden';
  const say = (el) => (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const tag = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '');
  const chain = (el) => { const up = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) up.unshift(e); return up; };

  // Structure.
  if (!root.lang) fails.push('html has no lang');
  const heads = [...doc.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(shown);
  const h1 = heads.filter((x) => x.tagName === 'H1').length;
  if (h1 !== 1) fails.push(`${h1} visible h1 (want 1)`);
  heads.reduce((last, x) => { const n = Number(x.tagName[1]); if (n > last + 1) fails.push(`heading jumps from h${last} to h${n}: "${say(x)}"`); return n; }, 0);
  if (!doc.querySelector('main')) fails.push('no main landmark');

  // Names, target sizes, things that only look like buttons.
  const hits = [...doc.querySelectorAll(HIT)].filter(shown);
  for (const el of hits) {
    const label = el.labels && [...el.labels].map((l) => l.textContent).join(' ');
    const by = (el.getAttribute('aria-labelledby') || '').split(' ').map((id) => doc.getElementById(id)?.textContent || '').join(' ');
    if (!(el.getAttribute('aria-label') || by || label || el.textContent || el.alt || '').trim()) fails.push(`no name: ${tag(el)}`);
    if (el.disabled) continue;
    const box = (el.matches('input[type=radio], input[type=checkbox]') && el.closest('label') || el).getBoundingClientRect();
    if (box.width < minTarget - 0.5 || box.height < minTarget - 0.5) fails.push(`small target ${Math.round(box.width)}x${Math.round(box.height)}: ${tag(el)} "${say(el)}"`);
    if (el.tabIndex > 0) fails.push(`positive tabindex: ${tag(el)}`);
  }
  for (const el of doc.querySelectorAll('[onclick], div[data-f], span[data-f], li[data-f]')) if (!el.matches(HIT)) fails.push(`click handler on a plain element: ${tag(el)}`);
  for (const el of doc.querySelectorAll('img:not([alt])')) fails.push(`img without alt: ${tag(el)}`);
  for (const el of [...doc.querySelectorAll('svg, canvas')].filter(shown)) {
    if (el.closest('[aria-hidden="true"]') || el.parentElement.closest('svg')) continue;
    if (!(el.getAttribute('role') === 'img' && el.getAttribute('aria-label'))) fails.push(`picture with no text and not hidden: ${tag(el)}`);
  }

  // Contrast of every piece of visible text (text inside pictures is skipped).
  const base = root.classList.contains('tv') ? FELT : [255, 255, 255];
  const seen = new Set();
  const walk = doc.createTreeWalker(doc.body, win.NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const el = node.parentElement;
    if (!node.data.trim() || !shown(el) || el.closest('svg, script, style, [disabled], [aria-disabled="true"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue; // text kept for screen readers only
    const up = chain(el);
    let bg = base, opacity = 1;
    for (const e of up) {
      const c = rgba(css(e).backgroundColor);
      if (c[3] > 0) bg = over(c, bg);
      opacity *= Number(css(e).opacity);
    }
    const fg = rgba(css(el).color);
    const ink = over([fg[0], fg[1], fg[2], fg[3] * opacity], bg);
    const size = parseFloat(css(el).fontSize), bold = Number(css(el).fontWeight) >= 700;
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    // A sign with an edge drawn round it (a chess piece) is seen by its edge as much as by its fill.
    const edge = css(el).textShadow.match(/rgba?\([^)]+\)/);
    const got = Math.max(contrast(ink, bg), edge ? contrast(over(rgba(edge[0]), bg), bg) : 0);
    const key = `${tag(el)}|${ink.map(Math.round)}|${bg.map(Math.round)}`;
    if (got < need && !seen.has(key)) { seen.add(key); fails.push(`contrast ${got.toFixed(2)} (want ${need}): ${tag(el)} "${say(el)}" ${Math.round(size)}px`); }
  }

  if (root.scrollWidth > win.innerWidth) fails.push(`sideways scroll: page is ${root.scrollWidth}px in a ${win.innerWidth}px window`);

  return {
    width: win.innerWidth,
    title: heads[0] ? say(heads[0]) : '',
    headings: heads.map((x) => x.tagName.toLowerCase()).join(' '),
    targets: hits.length,
    live: doc.querySelectorAll('[role=status], [role=alert], [aria-live]').length,
    fails,
  };
}
