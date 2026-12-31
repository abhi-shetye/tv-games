// Mancala on a phone: the board seen from your side. Your six pits are the buttons; tap one to sow its seeds.
import { h, patch } from '../../kit/pieces.js';
import { store, story } from './rules.js';

const SIX = [0, 1, 2, 3, 4, 5];
const seeds = (n) => `${n} ${n === 1 ? 'seed' : 'seeds'}`;

export default function start(ctx) {
  const P = ctx.players;
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const pad = h('div', { class: 'man-pad', role: 'group', 'aria-label': 'The board, seen from your side' });
  ctx.root.append(say, pad);
  let mine = false;

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !Array.isArray(v.pits)) return;
    const me = v.you, myTurn = v.turn === me, rival = P[1 - me]?.name ?? 'The other player';
    if (myTurn && !mine) ctx.buzz(60);
    mine = myTurn;
    // What happened last comes first, then what to do.
    const told = v.did ? `${story(v.did, P[v.did.who]?.name ?? rival, v.did.who === me)} ` : '';
    say.textContent = !myTurn ? v.note : `${told}${v.did?.who === me ? '' : 'Your turn. '}Tap one of your pits.`;
    const hollow = (i, tag = 'span', more = {}) => h(tag, { class: `man-sq${i === v.last ? ' last' : ''}`, text: String(v.pits[i]), ...more });
    patch(pad, JSON.stringify([v.pits, myTurn, v.last]), () => [
      h('p', { class: 'man-end them' }, `${rival}'s store`, hollow(store(1 - me))),
      // Your pit k is pit me * 7 + k of the whole board, and the pit across from pit i is pit 12 - i.
      SIX.map((k) => hollow(12 - me * 7 - k, 'span', { role: 'img', 'aria-label': `${rival}'s pit across from your pit ${k + 1}: ${seeds(v.pits[12 - me * 7 - k])}` })),
      SIX.map((k) => hollow(me * 7 + k, 'button', {
        type: 'button', 'data-f': `pit${k}`, disabled: !myTurn || !v.pits[me * 7 + k],
        'aria-label': `Your pit ${k + 1}: ${seeds(v.pits[me * 7 + k])}`, onclick: () => ctx.send({ pit: k }),
      })),
      h('p', { class: 'man-end you' }, 'Your store', hollow(store(me))),
    ]);
  });

  return { stop() {} };
}
