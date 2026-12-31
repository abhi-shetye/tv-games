// Kho Kho on a phone: a stick to run and a Kho button for the chaser. The line says your job now.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

// What each job is: [while the count or the half time runs, while the play is on].
const JOBS = {
  chase: ['You chase first.', 'You chase! Touch the runners. Next to a seated team-mate, press Kho to send them.'],
  seat: ['Your team chases. Wait for a Kho.', 'Wait for a Kho.'],
  run: ['You run first.', 'Run! Keep away from the chaser.'],
  wait: ['Your team runs. Wait for your turn.', 'Wait for your turn to run.'],
  tagged: ['', 'You are tagged. Wait for your next turn.'],
};

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Kho', hint: 'Drag to run' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const job = JOBS[v.role] ?? JOBS.wait, score = Array.isArray(v.score) ? v.score : [0, 0];
    const result = v.won === v.side ? 'Your team won' : v.won < 0 ? 'A draw' : 'The other team won';
    pad.off(v.phase === 'play' && v.role !== 'chase' && v.role !== 'run'); // seated or out of the court: nothing to steer
    if (v.role !== 'chase') pad.button.setAttribute('aria-disabled', 'true'); // only the chaser gives a Kho
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} ${job[0]}`
      : v.phase !== 'play' ? `${result}, ${Number(score[v.side]) || 0} to ${Number(score[1 - v.side]) || 0}.`
        : v.rest ? `Half time. ${job[0]}` : job[1];
  });

  return { stop() { pad.destroy(); } };
}
