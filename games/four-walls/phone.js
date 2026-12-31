// Four Walls on a phone: a touchpad. Your paddle goes where your finger is, along your own wall.
import { h, token } from '../../kit/pieces.js';
import { WALLS } from './rules.js';

export default function start(ctx) {
  const say = h('p', { class: 'arena-say', role: 'status', text: 'Get ready.' });
  let wall = -1; // the wall I guard: the TV says which
  // Only the one number that moves the paddle is sent: up and down for a side wall, left and right for the others.
  const zone = ctx.pads.slide((x, y) => { if (wall >= 0) ctx.send({ p: wall < 2 ? y : x }, true); }, token(ctx.me.token, ctx.me.name), 'Slide your finger');
  const pad = h('div', { class: 'arena-pads solo' }, say, zone.el);
  ctx.root.append(pad);

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !WALLS[v.wall]) return;
    if (v.buzz) ctx.buzz(v.buzz);
    wall = v.wall;
    const how = wall < 2 ? 'Slide up and down.' : 'Slide left and right.';
    zone.el.querySelector('.hint').textContent = how;
    pad.classList.toggle('fw-ud', wall < 2); // the piece under the finger keeps to the one way that counts
    pad.classList.toggle('fw-lr', wall >= 2);
    pad.classList.toggle('out', v.phase === 'play' && !v.lives);
    say.textContent = v.phase === 'count' ? `Round ${v.round} of ${v.of}. ${how} You guard the ${WALLS[wall]} wall.`
      : v.phase === 'play' ? (v.lives ? `${how} You guard the ${WALLS[wall]} wall. ${v.lives} ${v.lives === 1 ? 'life' : 'lives'} left.` : 'You are out this round. Your wall is solid now.')
        : `${v.took} won that round. You have ${v.pts} ${v.pts === 1 ? 'point' : 'points'}.`;
  });

  return { stop() { zone.destroy(); } };
}
