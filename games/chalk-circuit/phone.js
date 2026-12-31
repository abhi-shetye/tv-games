// Chalk Circuit on a phone. The car drives itself. Steer with two buttons (hold Left or Right, both to brake) or
// with a stick (drag sideways to steer, pull down to brake); one more button uses your item.
import { h, places, token } from '../../kit/pieces.js';
import { teamLine } from '../../kit/teams.js';
import { ITEMS } from './rules.js';

const KEYS = { ArrowLeft: 1, a: 1, ArrowRight: 2, d: 2, ArrowDown: 3, s: 3 }; // 1 steers left, 2 right, 3 is both: brake
const STORE = 'tvg.steer'; // this phone remembers which way its player steers

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Get ready.' });
  const alarm = h('p', { class: 'alarm game-say', role: 'status' });
  const arrow = (text) => h('span', { class: 'arrow', 'aria-hidden': 'true', text });
  let left = false, right = false, sx = 0, sy = 0, sent = { x: 0, b: 0 }, view = null, sticky = false;
  const keys = new Set();

  const lefty = ctx.pads.hold([arrow('\u2039'), 'Left'], (on) => { left = on; steer(); }, 'left');
  const righty = ctx.pads.hold([arrow('\u203A'), 'Right'], (on) => { right = on; steer(); }, 'right');
  const pad = ctx.pads.stick((x, y) => { sx = x; sy = y; steer(); }, token(ctx.me.token, ctx.me.name), 'Drag to steer, down to brake');
  const item = ctx.pads.press('No item', use, 'use');
  const other = h('span'); // the way to steer that the switch changes to
  const swap = h('button', { class: 'btn quiet mode', type: 'button', onclick: () => setMode(!sticky) }, h('span', { class: 'sub', text: 'Steer with ' }), other);
  // One grid, so a phone held sideways gets the steering at the ends and the words in the middle.
  const pads = h('div', { class: 'race-pads' },
    h('div', { class: 'race-me' }, token(ctx.me.token, ctx.me.name, true), h('div', null, say, alarm)),
    lefty.el, righty.el, pad.el, item.el, swap);
  ctx.root.append(
    pads,
    h('p', { class: 'race-keys', text: 'On a keyboard: Left and Right arrows steer, Down brakes, Space uses the item.' }),
  );
  item.el.setAttribute('aria-disabled', 'true');
  try { sticky = localStorage.getItem(STORE) === 'stick'; } catch { /* private mode: buttons */ }
  setMode(sticky);

  function setMode(stick) {
    sticky = stick;
    try { localStorage.setItem(STORE, stick ? 'stick' : 'buttons'); } catch { /* private mode: the choice lasts for this game */ }
    pads.classList.toggle('sticky', stick);
    lefty.el.hidden = righty.el.hidden = stick;
    pad.el.hidden = !stick;
    other.textContent = stick ? 'buttons' : 'a stick';
    left = right = false; // nothing stays held on a control that has gone
    sx = sy = 0;
    steer();
  }

  // What the TV hears: x from -1 (full left) to 1 (full right), and b, the brake. Buttons and keys come before the stick.
  function steer() {
    let k = (left ? 1 : 0) | (right ? 2 : 0);
    for (const key of keys) k |= KEYS[key];
    const x = k === 1 ? -1 : k === 2 ? 1 : k === 3 ? sent.x // both held: brake, and keep turning the way it was turning
      : Math.abs(sx) < 0.1 ? 0 : sx; // a thumb at rest drives straight
    const b = k === 3 || sy > 0.6 ? 1 : 0;
    if (x === sent.x && b === sent.b) return;
    sent = { x, b };
    ctx.send(sent, true);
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
    if (v.sync) ctx.send(sent, true); // the TV lost track of this phone for a moment: say again what is held
    const racing = v.phase === 'race' && !v.finished, place = `${places(v.place - 1)} of ${v.of}`;
    pads.classList.toggle('idle', v.phase === 'result' || v.finished);
    item.el.textContent = racing && ITEMS[v.item] ? `Use ${ITEMS[v.item]}` : 'No item';
    item.el.setAttribute('aria-disabled', String(!(racing && ITEMS[v.item])));
    const inTeam = v.side != null; // a cup in teams: the team's cup points are the average of its drivers' points
    say.textContent = v.phase === 'grid' ? `${inTeam ? `${teamLine(v.side, v.mates)} ` : ''}Race ${v.race} of ${v.races}: ${v.track}. You start ${place}. Get ready.`
      : v.phase === 'result' ? `Race ${v.race} of ${v.races}: you came ${place} and get ${v.points} ${v.points === 1 ? 'point' : 'points'}. Cup total: ${v.total}.${inTeam ? ` Your team has ${v.team} ${v.team === '1' ? 'point' : 'points'}.` : ''}`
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
      pad.destroy();
      item.destroy();
    },
  };
}
