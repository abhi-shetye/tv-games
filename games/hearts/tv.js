// Hearts on the TV: the trick in the middle, and beside it the points everyone has taken. Hands stay on the phones.
import { rosterRow, namesText, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor, cardName, suitOf } from '../../kit/rules.js';
import { tvTricks } from '../../kit/tricktable.js';
import * as T from '../../kit/tricks.js';
import * as H from './rules.js';

const TRICK_MS = QUICK ? 300 : 2400; // how long a finished trick stays on the table
const SHOW_MS = QUICK ? 1000 : 6000; // how long the points of a hand stay up

export default function start(ctx) {
  const P = ctx.players;
  const g = H.newGame(P.length, Math.random, QUICK ? 1 : H.HANDS, QUICK ? 4 : undefined);
  const ui = tvTricks(ctx, 'ht', 'Follow the suit that was led if you can; the highest card of that suit takes the trick. Every heart you take is 1 point against you, and the Queen of spades is 13. Take every one of them and the others get the points instead. The fewest points wins.', 'Points against');
  let note = '', timer = 0, pause = false;

  const viewOf = (i) => ({
    you: i, hand: g.hand.hands[i], can: pause ? [] : T.legal(g.hand, i), turn: g.phase === 'play' && !pause ? g.hand.turn : null,
    phase: g.phase, taken: H.taken(g, i), gain: g.results?.[i] ?? null, moon: g.moon, score: g.scores[i], deal: g.deal, deals: g.hands, note,
  });

  // What a trick cost its winner, in words: "2 hearts and the Queen of spades".
  function load(trick) {
    const hearts = trick.filter(([, card]) => suitOf(card) === H.HEARTS).length, queen = trick.some(([, card]) => card === H.QUEEN);
    return [hearts && `${hearts} ${hearts > 1 ? 'hearts' : 'heart'}`, queen && 'the Queen of spades'].filter(Boolean).join(' and ');
  }

  function update(text) {
    note = text;
    ui.say.textContent = text;
    const still = pause || g.phase === 'scored', tricks = g.hand.won.reduce((a, b) => a + b, 0);
    ui.facts([['Hand', `${g.deal} of ${g.hands}`], ['Trick', `${Math.min(g.size, tricks + (still ? 0 : 1))} of ${g.size}`], ['Trump', 'None']]);
    ui.trick(P, g.hand, still, (who) => (still && g.hand.last?.winner === who ? (load(g.hand.last.trick) ? `Takes ${load(g.hand.last.trick)}` : 'Takes the trick') : null));
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, {
      now: !still && g.hand.turn === i, pts: g.scores[i],
      tag: g.phase === 'scored' ? (g.moon === i ? 'Took them all: 0' : `+${g.results[i]} this hand`) : `${H.taken(g, i)} this hand`,
    })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // A card is down. A trick that is full stays on the table for a moment; after the last one the hand is scored.
  function played(who, card, res) {
    if (!res.done) { ctx.sound.play('tick'); return update(`${P[who].name} plays the ${cardName(card)}.`); }
    const cost = load(g.hand.last.trick);
    ctx.sound.play(cost ? 'out' : 'pickup');
    pause = true;
    update(`${P[res.winner].name} takes the trick${cost ? `, and with it ${cost}` : ''}.`);
    timer = setTimeout(() => {
      pause = false;
      if (g.phase !== 'scored') return update(`${P[res.winner].name} leads.`);
      const clean = P.filter((p, i) => !g.results[i]).map((p) => p.name);
      ctx.sound.play(g.over ? 'win' : 'start');
      update(`Hand ${g.deal} is over. ${g.moon !== null ? `${P[g.moon].name} took every heart and the Queen: the points go to everyone else.` : clean.length ? `${namesText(clean)} took no points.` : 'Everyone took points.'}`);
      timer = setTimeout(() => {
        if (g.over) return ctx.end(rankBy(P.map((p, i) => [p.id, -g.scores[i]])), statsFor(P, (p, i) => ({ 'Points against': g.scores[i], Hearts: g.hearts[i], 'Queens of spades': g.queens[i] })));
        H.nextDeal(g);
        update(`Hand ${g.deal} of ${g.hands}. ${P[g.hand.turn].name} leads.`);
      }, SHOW_MS);
    }, TRICK_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || pause) return;
    const res = H.play(g, who, msg.play);
    if (res) played(who, msg.play, res);
  });

  update(`Hand 1 of ${g.hands}. ${P[g.hand.turn].name} leads.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      const out = pause ? null : H.skip(g);
      if (out) played(out.who, out.card, out.res);
    },
    stop() { clearTimeout(timer); },
  };
}
