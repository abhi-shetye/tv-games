// Kabaddi on a phone: a stick to move and a Grab button for the defenders. The line says your job in this raid.
import { gamepad } from '../../kit/gamepad.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const pad = gamepad(ctx, { button: 'Grab', hint: 'Drag to move' }, (x, y) => ctx.send({ s: [x, y] }, true), () => ctx.send({ a: 1 }));
  const grab = pad.button;
  let cooling = null, role = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    role = v.role;
    if (v.cool) { // the grab reached nobody: show the wait until the next one
      grab.textContent = 'Wait';
      clearTimeout(cooling);
      cooling = setTimeout(() => { grab.textContent = 'Grab'; if (role === 'defend') grab.removeAttribute('aria-disabled'); }, v.cool * 1000);
    }
    pad.off(v.phase === 'play' && role === 'out');
    if (role !== 'defend' || grab.textContent === 'Wait') grab.setAttribute('aria-disabled', 'true'); // only a defender grabs

    const mates = Array.isArray(v.mates) ? v.mates.map(String) : [], raider = String(v.raider ?? ''), score = Array.isArray(v.score) ? v.score : [0, 0];
    const first = role === 'raid' ? 'You raid first.' : role === 'defend' ? `${raider} raids first. You defend.` : `${raider} raids first, for your team.`;
    const job = role === 'raid' ? (v.held ? 'They hold you! Pull for your half.' : 'You raid! Cross the line, touch them, and get home before your breath is gone.')
      : role === 'defend' ? (v.touched ? `${raider} touched you. Keep pressing Grab to hold ${raider}, or you are out.` : `${raider} raids. Keep away, or press Grab when ${raider} is close: ${v.need > 1 ? 'two of you must hold at once' : 'one hold is enough'}.`)
        : role === 'out' ? 'You are out. A point for your team brings you back.' : `${raider} raids for your team. Wait in your half.`;
    const result = v.won === v.side ? 'Your team won' : v.won < 0 ? 'A draw' : 'The other team won';
    pad.say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)} ${first}`
      : v.phase === 'play' ? job : `${result}, ${Number(score[v.side]) || 0} to ${Number(score[1 - v.side]) || 0}.`;
  });

  return { stop() { clearTimeout(cooling); pad.destroy(); } };
}
