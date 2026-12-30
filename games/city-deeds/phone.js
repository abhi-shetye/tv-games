// City Deeds on a phone: roll on your turn, answer yes or no to an offer, and see your money and your deeds.
import { h, patch } from '../../kit/pieces.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Setting up the board.' });
  const acts = h('div', {});
  const tip = h('p', { class: 'fine' });
  const deeds = h('div', {});
  ctx.root.append(say, acts, tip, deeds);
  let nudged = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || typeof v.need !== 'string' || !Array.isArray(v.deeds)) return;
    if (v.buzz) ctx.buzz(v.buzz);
    const mine = v.turn === ctx.me.id, rolling = mine && v.need === 'roll';
    if (mine && nudged !== v.line) { nudged = v.line; ctx.buzz(60); }
    say.textContent = rolling ? `Your turn. ${v.line}` : v.line;
    patch(acts, JSON.stringify([mine, v.need, v.offer, v.name, v.out]), () => (rolling
      ? h('button', { class: 'btn wide ludo-roll', type: 'button', 'data-f': 'roll', text: 'Roll the dice', onclick: () => ctx.send({ roll: 1 }) })
      : v.offer ? h('div', { class: 'board-acts two' },
        h('button', { class: 'btn', type: 'button', 'data-f': 'yes', text: v.need === 'buy' ? `Buy ${v.offer.name} for ${v.offer.cost}` : `Build a house for ${v.offer.cost}`, onclick: () => ctx.send({ yes: true }) }),
        h('button', { class: 'btn quiet', type: 'button', 'data-f': 'no', text: v.need === 'buy' ? 'Do not buy' : 'Not now', onclick: () => ctx.send({ yes: false }) }))
        : h('p', { class: 'fine', text: v.need === 'over' ? 'The game is over.' : v.out ? 'You are out of money. Watch the others on the TV.' : `${v.name} is playing. Watch the board on the TV.` })));
    tip.textContent = v.out ? 'You have nothing left.' : `You have ${v.money} in cash and stand on ${v.at}. With your deeds you are worth ${v.worth}.`;
    patch(deeds, JSON.stringify(v.deeds), () => (v.deeds.length ? h('details', { class: 'more', 'data-k': 'deeds' },
      h('summary', { 'data-f': 'deeds', text: `Your deeds (${v.deeds.length})` }),
      h('ul', { class: 'cd-deeds' }, v.deeds.map((d) => h('li', {}, h('strong', { text: d.name }), ` ${d.group}. Rent ${d.rent}${d.houses ? `, ${d.houses} ${d.houses === 1 ? 'house' : 'houses'}` : ''}.`))))
      : h('p', { class: 'fine', text: 'You own no deeds yet.' })));
  });

  return { stop() {} };
}
