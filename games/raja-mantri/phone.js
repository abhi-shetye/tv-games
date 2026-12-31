// Raja Mantri Chor Sipahi on a phone: your own chit, which nobody else sees, and what it means for you this
// round. The Mantri also gets the two names to pick the Chor from.
import { h, patch, countdown } from '../../kit/pieces.js';
import { ROLES, LEGEND } from './rules.js';

const INFO = new Map(ROLES.map(([key, name, english, worth]) => [key, { name, english, worth }]));

// A paper chit. Open, it shows the role, its English word and its worth. Without a role it is folded and
// keeps its secret. The TV uses it too.
export function chit(role) {
  const r = INFO.get(role);
  return h('div', { class: `rmc-chit${r ? '' : ' folded'}` }, r
    ? [h('span', { class: 'role', text: r.name }), h('span', { class: 'eng', text: r.english }), h('span', { class: 'worth', text: String(r.worth) })]
    : h('span', { class: 'tag', text: 'Secret' }));
}

export default function start(ctx) {
  const name = (id) => ctx.players.find((p) => p.id === id)?.name ?? 'Someone';
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the chits.' });
  const clock = countdown();
  const mine = h('div', { class: 'rmc-mine' });
  const picks = h('div', { class: 'board-acts rmc-picks' });
  const foot = h('p', { class: 'fine' });
  ctx.root.append(h('div', { class: 'game-head' }, say, clock.el), mine, picks, foot, h('p', { class: 'fine', text: `The chits: ${LEGEND}` }));
  let buzzed = '';

  ctx.onMessage((v) => {
    if (!v || typeof v !== 'object' || !INFO.has(v.role)) return;
    const shown = v.phase === 'show', mantri = name(v.mantri), chor = name(v.chor);
    // The English word stands beside a Hindi name the first time this line uses it: in round 1.
    const [Raja, Mantri, Sipahi, Chor] = ROLES.map(([, hindi, english]) => (v.round === 1 ? `${hindi} (${english})` : hindi));
    clock.set(v.phase === 'guess' ? v.ms : 0);
    patch(mine, `${v.round}:${v.role}`, () => chit(v.role));
    patch(picks, JSON.stringify([v.round, v.phase, v.suspects]), () => (v.suspects ?? []).map((id, i) => h('button', {
      class: 'btn', type: 'button', 'data-f': `pick${i}`, text: name(id), onclick: () => ctx.send({ pick: id }),
    })));

    say.textContent = v.phase === 'over' ? 'That was the last round.'
      : !shown ? {
        raja: `You are the ${Raja}. You keep 1000 whatever happens. ${mantri} is your ${Mantri}.`,
        mantri: `You are the ${Mantri}. Which of these two is the ${Chor}?`,
        sipahi: `You are the ${Sipahi}. You keep 500 whatever happens.`,
        chor: `You are the ${Chor}. Hope the ${Mantri} picks the other one.`,
      }[v.role]
      : v.role === 'mantri' ? (v.right ? `Right! ${chor} was the Chor. You keep 800.` : `${v.pick ? 'Wrong.' : 'Time ran out.'} ${chor} was the Chor and takes your 800.`)
      : v.role === 'chor' ? (v.right ? `${mantri} found you. You get nothing.` : `${v.pick ? `${mantri} picked ${name(v.pick)}.` : `${mantri} ran out of time.`} You take the Mantri's 800.`)
      : `${v.right ? `${mantri} found the ${Chor}: ${chor}.` : `${mantri} did not find the ${Chor}. It was ${chor}.`} You get ${v.gain}.`;

    foot.textContent = `Round ${v.round} of ${v.of}. Your total is ${v.total}.`;
    // A buzz when it is yours to pick, and one for the result (a long one when the round gave you nothing).
    const key = `${v.round}:${v.phase}`;
    if (key !== buzzed && (shown || v.suspects)) { buzzed = key; ctx.buzz(shown && !v.gain ? 200 : 60); }
  });

  return { stop() { clock.stop(); } };
}
