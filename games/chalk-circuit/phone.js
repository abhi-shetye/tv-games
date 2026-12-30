// Chalk Circuit on a phone. The car drives itself: hold Left or Right to steer, both to brake, and use your item.
import { h, places, token } from '../../kit/pieces.js';
import { ITEMS } from './rules.js';

const KEYS = { ArrowLeft: 1, a: 1, ArrowRight: 2, d: 2, ArrowDown: 3, s: 3 }; // 1 steers left, 2 right, 3 is both: brake

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Get ready.' });
  const alarm = h('p', { class: 'alarm game-say', role: 'status' });
  const arrow = (text) => h('span', { class: 'arrow', 'aria-hidden': 'true', text });
  let left = false, right = false, sent = 0, view = null;
  const keys = new Set();

  const lefty = ctx.pads.hold([arrow('\u2039'), 'Left'], (on) => { left = on; steer(); }, 'left');
  const righty = ctx.pads.hold([arrow('\u203A'), 'Right'], (on) => { right = on; steer(); }, 'right');
  const item = ctx.pads.press('No item', use, 'use');
  // One grid, so a phone held sideways gets a zone at each end and the words in the middle.
  const pads = h('div', { class: 'race-pads' },
    h('div', { class: 'race-me' }, token(ctx.me.token, ctx.me.name, true), h('div', null, say, alarm)), lefty.el, righty.el, item.el);
  ctx.root.append(
    pads,
    h('p', { class: 'race-keys', text: 'On a keyboard: Left and Right arrows steer, Down brakes, Space uses the item.' }),
  );
  item.el.setAttribute('aria-disabled', 'true');

  function steer() {
    let k = (left ? 1 : 0) | (right ? 2 : 0);
    for (const key of keys) k |= KEYS[key];
    if (k === sent) return;
    sent = k;
    ctx.send({ k });
  }
  function use() { if (view?.item && view.phase === 'race' && !view.finished) ctx.send({ use: 1 }); }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, textarea, select')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if ((k === ' ' || k === 'Enter') && !e.target.closest?.('button, a, summary')) { // on a button, the key belongs to that button
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) use();
      return;
    }
    if (!KEYS[k]) return;
    e.preventDefault();
    if (e.type === 'keydown') keys.add(k); else keys.delete(k);
    steer();
  }
  function letGo() { keys.clear(); steer(); }
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKey);
  window.addEventListener('blur', letGo);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    view = v;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.sync) ctx.send({ k: sent }); // the TV lost track of this phone for a moment: say again what is held
    const racing = v.phase === 'race' && !v.finished, place = `${places(v.place - 1)} of ${v.of}`;
    pads.classList.toggle('idle', v.phase === 'result' || v.finished);
    item.el.textContent = racing && ITEMS[v.item] ? `Use ${ITEMS[v.item]}` : 'No item';
    item.el.setAttribute('aria-disabled', String(!(racing && ITEMS[v.item])));
    say.textContent = v.phase === 'grid' ? `Race ${v.race} of ${v.races}: ${v.track}. You start ${place}. Get ready.`
      : v.phase === 'result' ? `Race ${v.race} of ${v.races}: you came ${place} and get ${v.points} ${v.points === 1 ? 'point' : 'points'}. Cup total: ${v.total}.`
      : v.finished ? `You finished ${place}. ${v.closing ? 'Waiting for the rest.' : ''}`
      : `Lap ${v.lap} of ${v.laps}. You are ${places(v.place - 1)}.`;
    alarm.textContent = !racing ? '' : v.wrong ? 'Wrong way. Turn round.' : v.off ? 'Off the road. Slow here.'
      : v.closing ? 'The winner is in. Hurry.' : '';
  });

  return {
    stop() {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', letGo);
      lefty.destroy();
      righty.destroy();
      item.destroy();
    },
  };
}
