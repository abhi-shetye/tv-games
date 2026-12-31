// Bumper Arena on a phone: one line that says where you stand, a steering pad and a dash button.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Dash' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ dash: 1 }));
  const dash = pad.button;
  let cooling = null;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (v.cool) { // the TV accepted a dash: show the wait until the next one
      dash.setAttribute('aria-disabled', 'true');
      dash.textContent = 'Wait';
      clearTimeout(cooling);
      cooling = setTimeout(() => { dash.textContent = 'Dash'; if (!pad.pad.classList.contains('out')) dash.removeAttribute('aria-disabled'); }, v.cool * 1000);
    }
    pad.off(!v.alive && v.phase === 'play');
    const team = v.side == null ? '' : `${teamLine(v.side, v.mates)} `;
    const score = ` ${team ? 'Your team has' : 'You have'} ${v.wins} of ${v.target}.`;
    pad.say.textContent = v.phase === 'count' ? `${team}Round ${v.round}. Get ready.`
      : v.phase === 'play' ? (v.alive ? `Round ${v.round}. Stay on the island.` : 'You are out this round.')
      : v.won ? `${team ? 'Your team takes' : 'You take'} the round!${score}`
      : v.winner ? `${v.winner} takes the round.${score}` : `Nobody takes the round.${score}`;
  });

  return { stop() { clearTimeout(cooling); pad.destroy(); } };
}
