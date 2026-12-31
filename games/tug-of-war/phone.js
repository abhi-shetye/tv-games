// Tug of War on a phone: two big buttons, one for each hand. Tap them in turn to pull.
import { buttonpad } from '../../kit/gamepad.js';

const SIDES = ['LEFT', 'RIGHT'];
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);

export default function start(ctx) {
  const pad = buttonpad(ctx, ['Left hand', 'Right hand'], (i) => ctx.send({ h: i }));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates.map(String) : [];
    const team = `You pull ${SIDES[v.side]}${mates.length ? ` with ${list(mates)}` : ''}.`; // the side is also the way the flag must go
    const result = v.won === v.side ? 'Your team took that round.' : v.won < 0 ? 'The flag is dead centre. Both teams share that round.' : 'The other team took that round.';
    pad.say.textContent = v.phase === 'count' ? `Round ${v.round} of ${v.of}. ${team}`
      : v.phase === 'play' ? `${team} Tap Left hand, Right hand, in turn. The same hand twice slips.`
        : `${result} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { pad.destroy(); } };
}
