// Air Hockey on a phone: a touchpad. It is your half of the table; your mallet goes where your finger is.
import { h, token } from '../../kit/pieces.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const zone = ctx.pads.slide((x, y) => ctx.send({ p: [x, y] }, true), token(ctx.me.token, ctx.me.name), 'This is your half of the table');
  ctx.root.append(h('div', { class: 'arena-pads solo' }, say, zone.el));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.score)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mine = v.score[v.side], theirs = v.score[1 - v.side];
    say.textContent = v.over ? (v.won ? `You win ${mine} to ${theirs}!` : `You lose ${mine} to ${theirs}.`)
      : `${teamLine(v.side, Array.isArray(v.mates) ? v.mates : [])} You defend the ${v.side ? 'right' : 'left'} goal. ${mine} to ${theirs}, first to ${v.target}.`;
  });

  return { stop() { zone.destroy(); } };
}
