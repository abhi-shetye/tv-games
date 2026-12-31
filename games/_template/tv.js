// A tiny example game: tap your button, first to 10 taps wins. Copy this folder to start your own game.
// This file runs on the TV. The TV holds the whole game; phones only send inputs and show what they are told.
import { h } from '../../kit/pieces.js';

const GOAL = 10;

export default function start(ctx) {
  // ctx.players: [{ id, name, token, away }]  ctx.root: your part of the TV page  ctx.sound.play(name)
  const taps = new Map(ctx.players.map((p) => [p.id, 0]));
  const list = h('ul', { class: 'stack' });
  ctx.root.append(h('h2', { text: `Tap race: first to ${GOAL}` }), list);

  // Rule: always send a phone its FULL view, never a change. Then a phone that rejoins needs nothing special.
  const viewOf = (id) => ({ taps: taps.get(id), goal: GOAL });
  const show = () => list.replaceChildren(...ctx.players.map((p) => h('li', { class: 'status', text: `${p.name}: ${taps.get(p.id)}` })));

  ctx.onInput((id, msg) => {
    // Everything a phone sends is untrusted. Check it before you use it.
    if (!taps.has(id) || !msg || msg.tap !== 1) return;
    taps.set(id, taps.get(id) + 1);
    show();
    ctx.send(id, viewOf(id));
    if (taps.get(id) < GOAL) return;
    // Finish with a ranking: groups of player ids, best first. Players in one group are tied.
    // The second thing is for the results screen: up to three facts about each player, by player id.
    const scores = [...new Set(taps.values())].sort((a, b) => b - a);
    ctx.end(scores.map((n) => ctx.players.filter((p) => taps.get(p.id) === n).map((p) => p.id)),
      Object.fromEntries(ctx.players.map((p) => [p.id, { Taps: taps.get(p.id) }])));
  });

  show();
  return {
    sync(id) { ctx.send(id, viewOf(id)); }, // a phone is ready (first time, or back after a drop)
    stop() {}, // clear your timers here
  };
}
