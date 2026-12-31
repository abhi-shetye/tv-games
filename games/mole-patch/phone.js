// Mole Patch on a phone: the patch as nine big buttons, placed as the holes on the TV. Watch the TV and tap the
// hole where the mole is. A button fires when the finger lands.
import { h } from '../../kit/pieces.js';

const PLACES = ['Top left', 'Top middle', 'Top right', 'Middle left', 'Middle', 'Middle right', 'Bottom left', 'Bottom middle', 'Bottom right'];
const NEWS = { hit: 'Got it!', hog: 'That was the hedgehog: 2 points gone.', late: 'Just too late.' };

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  let v = null, locked = false, timer = 0, seen = 0;

  const holes = PLACES.map((place, i) => {
    const b = ctx.pads.press('', () => { if (!locked && !v?.over) ctx.send({ h: i }); }, 'mp-hole');
    b.el.setAttribute('aria-label', `${place} hole`);
    return b;
  });
  const pad = h('div', { class: 'mp-pad', role: 'group', 'aria-label': 'The nine holes, placed as on the TV' }, holes.map((b) => b.el));
  ctx.root.append(h('div', { class: 'mp' }, say, pad));

  function show() {
    const off = locked || v.over;
    for (const b of holes) { // a dim pad: the holes do nothing just now
      if (off) b.el.setAttribute('aria-disabled', 'true');
      else b.el.removeAttribute('aria-disabled');
    }
    const head = v.over ? 'That was the last one.' : locked ? 'Wrong hole. Wait.' : NEWS[v.last?.[1]] ?? 'Watch the TV. Tap the hole where the mole is.';
    say.textContent = `${head} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || typeof msg.pts !== 'number') return;
    v = msg;
    clearTimeout(timer);
    locked = v.lock > 0;
    if (locked) timer = setTimeout(() => { locked = false; show(); }, v.lock); // the TV says how long; the phone opens the pad again by itself
    if (v.last && v.last[0] !== seen) {
      seen = v.last[0];
      if (v.last[1] !== 'late') ctx.buzz(v.last[1] === 'hit' ? 40 : 150);
    }
    show();
  });

  return { stop() { clearTimeout(timer); holes.forEach((b) => b.destroy()); } };
}
