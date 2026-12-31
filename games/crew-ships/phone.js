// Crew Ships on a phone: the pad of your job this round, and a line that says what the job is. The helm has the
// stick, a gunner has the guns, the carpenter has the Repair button; one player alone has the stick and Fire.
import { h } from '../../kit/pieces.js';
import { gamepad, buttonpad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

// For each job: its buttons (keys: buttons alone; button: beside the stick), its name and what to do.
const JOBS = {
  solo: { button: 'Fire', name: 'You sail alone', how: 'Steer with the stick; push further to go faster. Fire shoots at the side the other ship is on.' },
  helm: { name: 'You are at the helm', how: 'Steer with the stick; push further to go faster.' },
  guns: { keys: ['Left guns', 'Right guns'], name: 'You are the gunner', how: 'Fire the side that faces the other ship.' },
  left: { keys: ['Left guns'], name: 'You have the left guns', how: 'Fire when the other ship is on the left of your ship.' },
  right: { keys: ['Right guns'], name: 'You have the right guns', how: 'Fire when the other ship is on the right of your ship.' },
  bow: { keys: ['Bow gun'], name: 'You have the bow gun', how: 'Fire when your ship points at the other ship.' },
  carp: { keys: ['Repair'], name: 'You are the carpenter', how: 'Repair mends 2 hull for a plank.' },
};

export default function start(ctx) {
  const wait = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' }); // until the TV says which job is yours
  ctx.root.append(wait);
  let pad = null, job = '', timers = [];

  function build(next) { // a new job: a new pad
    wait.remove();
    timers.forEach(clearTimeout);
    pad?.destroy();
    pad?.pad.remove();
    job = next;
    const { keys, button } = JOBS[job];
    pad = keys ? buttonpad(ctx, keys, (i) => ctx.send({ a: i }))
      : gamepad(ctx, { button, hint: 'Drag to steer' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 0 }));
  }

  function cool(i, seconds) { // the TV fired gun button i: it says "Loading" until the gun is ready again
    const key = pad.pad.querySelectorAll('.dash')[i], label = (JOBS[job].keys ?? [JOBS[job].button])[i];
    if (!key || !(seconds > 0)) return;
    key.textContent = 'Loading';
    key.setAttribute('aria-disabled', 'true');
    clearTimeout(timers[i]);
    timers[i] = setTimeout(() => { key.textContent = label; key.removeAttribute('aria-disabled'); }, Math.min(seconds, 30) * 1000);
  }

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Object.hasOwn(JOBS, v.job)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.job !== job) build(v.job);
    if (v.cool) cool(v.key === 1 ? 1 : 0, v.cool);
    const { name, how } = JOBS[job], what = v.of > 1 ? 'that round' : 'the game';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} ${v.of > 1 ? `Round ${v.round} of ${v.of}. ` : ''}${name}. Your ship is on the ${v.side ? 'right' : 'left'}.`
      : v.phase === 'play' ? `${name}. ${how}${job === 'carp' ? ` Hull ${v.hull}, ${v.planks} ${v.planks === 1 ? 'plank' : 'planks'}.` : ''}`
        : `${v.won === v.side ? `Your team took ${what}.` : v.won < 0 ? `Both teams share ${what}.` : `The other team took ${what}.`} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { timers.forEach(clearTimeout); pad?.destroy(); } };
}
