// Tap Sprint on a phone: two big buttons, one for each foot. Tap them in turn, as fast as you can.
import { buttonpad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

const RUN = 'Run! Left, right, left, right. The same foot twice trips you.';
const JOBS = { run: RUN, next: 'Your leg is next. Get ready.', wait: 'Wait for your leg.', done: 'You have run. Cheer for your team.' }; // in teams: a relay

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Left foot', 'Right foot'], (i) => ctx.send({ f: i }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    const job = JOBS[v.job]; // set in teams only
    pad.off(v.phase === 'play' && (!!v.home || (!!job && v.job !== 'run')));
    pad.say.textContent = v.phase === 'count' ? (job ? `${teamLine(v.side, v.mates)} Relay ${v.round} of ${v.of}. ${v.job === 'run' ? 'You run the first leg.' : job}` : `Sprint ${v.round} of ${v.of}. Get ready.`)
      : v.phase === 'play' ? (job ?? (v.home ? 'You are home!' : RUN))
        : `${v.took} won that ${job ? 'relay' : 'sprint'}. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
