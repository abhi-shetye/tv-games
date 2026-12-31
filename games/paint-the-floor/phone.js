// Paint the Floor on a phone: a stick to push your roller with. The line says what you picked up, for as long
// as it lasts.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

// What a pickup does, and the seconds the line stays.
const GOT = { wide: ['You have a wide roller for 5 seconds.', 5], fast: ['You have speed for 5 seconds.', 5], bucket: ['Your bucket splashed a big patch.', 3] };

export default function start(ctx) {
  const pad = gamepad(ctx, { hint: 'Drag to roll' }, (x, y) => ctx.send({ s: [x, y] }, true));
  let last = null, got = '', timer = null;

  function show() {
    const v = last, team = v.side == null ? '' : `${teamLine(v.side, v.mates)} `;
    pad.say.textContent = v.phase === 'count' ? `${team}Find your piece.`
      : v.phase === 'play' ? (got || `Roll over the floor to paint it${team && ' for your team'}. Pick up what lands.`)
        : `${v.took} won. ${team ? 'Your team has' : 'You have'} ${v.tiles} ${v.tiles === 1 ? 'tile' : 'tiles'}.`;
  }

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object') return;
    if (v.buzz) ctx.buzz(v.buzz);
    if (Object.hasOwn(GOT, v.got)) {
      got = GOT[v.got][0];
      clearTimeout(timer);
      timer = setTimeout(() => { got = ''; show(); }, GOT[v.got][1] * 1000);
    }
    last = v;
    show();
  });

  return { stop() { clearTimeout(timer); pad.destroy(); } };
}
