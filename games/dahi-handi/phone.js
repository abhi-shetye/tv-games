// Dahi Handi on a phone: a slider. You are one person in your team's pyramid; slide left and right to hold them upright.
import { h, token } from '../../kit/pieces.js';
import { teamLine } from '../../kit/teams.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  const zone = ctx.pads.slide((x) => ctx.send({ p: x }, true), token(ctx.me.token, ctx.me.name), 'Slide left and right');
  ctx.root.append(h('div', { class: 'arena-pads solo dh-pads' }, say, zone.el));

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || (v.side !== 0 && v.side !== 1)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mates = Array.isArray(v.mates) ? v.mates : [];
    const place = !(v.rows > 1) ? '' : v.row === v.rows ? ' You are at the top of the pyramid.' : v.row === 1 ? ' You are in the bottom row of the pyramid.' : ` You are in row ${v.row} of ${v.rows} of the pyramid.`;
    const result = v.won === v.side ? 'Your pyramid won that round.' : v.won === 1 - v.side ? 'The other pyramid won that round.' : 'The pyramids are level. Both teams share that round.';
    say.textContent = v.phase === 'count' ? `${teamLine(v.side, mates)}${v.of > 1 ? ` Round ${v.round} of ${v.of}.` : ''}${place}`
      : v.phase === 'play' ? 'Slide left and right to hold your piece upright. The pyramid climbs while everyone in it is upright.'
        : `${result} You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { zone.destroy(); } };
}
