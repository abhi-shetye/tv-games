// Liar's Dice on a phone: your own dice face up, and on your turn a picker for the bid and the Liar button.
import { h, patch } from '../../kit/pieces.js';
import { die } from '../../kit/die.js';
import { bidText, cap, raises, lowestRaise } from './rules.js';

const FACES = [1, 2, 3, 4, 5, 6];

export default function start(ctx) {
  const me = ctx.me.id;
  const nameOf = (id) => (id === me ? 'you' : ctx.players.find((p) => p.id === id)?.name ?? 'someone');

  const say = h('p', { class: 'game-say', role: 'status', text: 'Rolling the dice.' });
  const mine = h('div', {});
  const now = h('p', { class: 'ld-now' });
  const picker = h('div', { class: 'ld-pick' });
  ctx.root.append(h('div', { class: 'ld-phone' }, h('div', {}, say, mine, now), picker));

  let v = null, pick = null, key = '';
  const can = (n, face) => raises(v.bid, v.total, n, face);

  // One die more or fewer. Going down to the number of the last bid, the face moves up to the first one that still raises it.
  function step(by) {
    const n = pick.n + by;
    pick = { n, face: can(n, pick.face) ? pick.face : v.bid.face + 1 };
    render();
  }

  function pickerKids() {
    if (!pick) { // the bid is every die on the table showing a six: nothing is higher
      return [h('p', { class: 'fine', text: 'The bid cannot go higher.' }),
        h('button', { class: 'btn warn wide', type: 'button', 'data-f': 'liar', text: 'Liar!', onclick: () => ctx.send({ call: 1 }) })];
    }
    return [
      h('div', { class: 'ld-step', role: 'group', 'aria-label': 'How many dice' },
        h('button', { class: 'btn quiet', type: 'button', 'data-f': 'minus', 'aria-label': 'One die fewer', disabled: !FACES.some((f) => can(pick.n - 1, f)), onclick: () => step(-1) }, '\u2212'),
        h('p', { class: 'ld-n' }, h('strong', { text: String(pick.n) }), pick.n === 1 ? ' die shows' : ' dice show'),
        h('button', { class: 'btn quiet', type: 'button', 'data-f': 'plus', 'aria-label': 'One die more', disabled: pick.n >= v.total, onclick: () => step(1) }, '+')),
      h('div', { class: 'ld-faces', role: 'group', 'aria-label': 'Which face' }, FACES.map((f) => h('button', {
        type: 'button', 'data-f': `f${f}`, 'aria-label': `Face ${f}`, 'aria-pressed': String(pick.face === f), disabled: !can(pick.n, f),
        onclick: () => { pick = { n: pick.n, face: f }; render(); },
      }, die(f)))),
      h('div', { class: `board-acts${v.bid ? ' two' : ''}` },
        h('button', { class: 'btn', type: 'button', 'data-f': 'bid', text: `Bid ${bidText(pick.n, pick.face)}`, onclick: () => ctx.send({ bid: [pick.n, pick.face] }) }),
        v.bid && h('button', { class: 'btn warn', type: 'button', 'data-f': 'liar', text: 'Liar!', onclick: () => ctx.send({ call: 1 }) })),
    ];
  }

  function render() {
    const turn = v.turn === me, gone = !v.dice.length;
    say.textContent = gone ? 'You are out. Watch the TV.'
      : !turn ? v.line
      : !v.bid ? 'Your turn. Make the first bid.'
      : pick ? 'Your turn. Raise the bid or call Liar.' : 'Your turn. Call Liar.';
    patch(mine, JSON.stringify(v.dice), () => (gone ? [] : [
      h('h2', { class: 'tag', text: 'Your dice' }),
      h('div', { class: 'ld-dice', role: 'img', 'aria-label': `Your dice show ${v.dice.join(', ')}` }, v.dice.map((d) => die(d))),
    ]));
    now.textContent = v.over || v.shown ? '' : v.bid ? `The bid: ${bidText(v.bid.n, v.bid.face)}, by ${nameOf(v.bid.by)}.` : 'No bid yet.';
    patch(picker, JSON.stringify([turn, v.bid, v.total, pick, gone, v.over]), () => (turn ? pickerKids()
      : gone || v.over ? [] : h('p', { class: 'fine', text: 'Watch the TV.' })));
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.dice) || !Number.isInteger(msg.total)) return;
    if (msg.turn === me && v?.turn !== me) ctx.buzz(60); // a nudge when your turn starts
    v = msg;
    // The picker always holds a legal raise: the lowest one when the turn or the bid changes.
    const k = JSON.stringify([v.turn, v.bid, v.total]);
    if (k !== key || (pick && !can(pick.n, pick.face))) pick = lowestRaise(v.bid, v.total);
    key = k;
    render();
  });

  return { stop() {} };
}
