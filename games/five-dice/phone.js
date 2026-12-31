// Five Dice on a phone: your five dice (tap one to keep it), the Roll button and your open boxes, best first.
// The TV rolls the dice; this page only asks for a roll, says which dice to keep and names the box.
import { h, patch, countdown } from '../../kit/pieces.js';
import { die } from '../../kit/die.js';
import { BOXES, ROLLS } from './rules.js';

const NAMES = new Map(BOXES);

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Getting the dice out.' });
  const clock = countdown();
  const dice = h('div', { class: 'fd-dice', role: 'group', 'aria-label': 'Your dice' });
  const acts = h('div', {});
  const boxes = h('div', { class: 'fd-boxes', role: 'group', 'aria-label': 'Your open boxes' });
  const foot = h('p', { class: 'fine' });
  ctx.root.append(h('div', { class: 'fd-phone' }, h('div', {}, h('div', { class: 'game-head' }, say, clock.el), dice, acts), h('div', { class: 'fd-pick' }, boxes, foot)));
  let v = null, round = 0;

  // Shown at once, so the tap feels instant; the TV's answer confirms it.
  function toggle(i) {
    v.keep = v.keep.map((kept, k) => (k === i ? !kept : kept));
    ctx.send({ keep: v.keep.flatMap((kept, k) => (kept ? [k] : [])) });
    render();
  }

  function render() {
    const live = v.phase === 'play' && !v.done, rolled = v.rolls > 0, left = ROLLS - v.rolls;
    const allKept = rolled && v.keep.every(Boolean);
    say.textContent = v.phase !== 'play' ? v.line
      : v.done ? 'Done. Wait for the others.'
      : !rolled ? `Round ${v.round} of ${v.rounds}. Roll your dice.`
      : left ? 'Tap dice to keep them. Roll again or pick a box.' : 'No rolls left. Pick a box.';

    patch(dice, JSON.stringify([v.dice, v.keep, live && rolled && left > 0]), () => v.dice.map((d, i) => h('button', {
      class: 'fd-die', type: 'button', 'data-f': `d${i}`, 'aria-label': `Die ${i + 1}: ${d || 'not rolled'}${v.keep[i] ? ', kept' : ''}`,
      'aria-pressed': String(v.keep[i]), disabled: !(live && rolled && left > 0), onclick: () => toggle(i),
    }, die(d), h('span', { class: 'fd-kept', text: v.keep[i] ? 'kept' : '' }))));

    patch(acts, JSON.stringify([live, left, allKept]), () => h('button', {
      class: 'btn wide fd-go', type: 'button', 'data-f': 'roll', disabled: !live || !left || allKept, onclick: () => ctx.send({ roll: 1 }),
    }, allKept && live && left ? 'All five are kept' : `Roll (${left} left)`));

    patch(boxes, JSON.stringify([v.opts, live && rolled]), () => v.opts.map(([id, points]) => h('button', {
      class: 'btn quiet fd-box', type: 'button', 'data-f': id, disabled: !(live && rolled), onclick: () => ctx.send({ box: id }),
    }, h('span', { text: NAMES.get(id) ?? id }), h('strong', { text: points == null ? '' : String(points) }))));

    foot.textContent = `${v.done ? `${NAMES.get(v.done) ?? v.done}: ${v.got}. ` : ''}Your total is ${v.total}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.dice) || !Array.isArray(msg.keep) || !Array.isArray(msg.opts)) return;
    v = msg;
    if (v.phase === 'play' && v.round !== round) { round = v.round; ctx.buzz(60); } // a new round: eyes back on the phone
    clock.set(v.phase === 'play' && !v.done ? v.ms : 0);
    render();
  });

  return { stop() { clock.stop(); } };
}
