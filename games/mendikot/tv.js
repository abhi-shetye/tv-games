// Mendikot on the TV: the trick in the middle, partners across from each other, and what each pair has taken.
// Hands stay on the phones.
import { rosterRow, QUICK } from '../../kit/pieces.js';
import { statsFor, cardName, SUITS } from '../../kit/rules.js';
import { tvTricks, suitText } from '../../kit/tricktable.js';
import * as T from '../../kit/tricks.js';
import * as M from './rules.js';

const TRICK_MS = QUICK ? 300 : 2400; // how long a finished trick stays on the table
const SHOW_MS = QUICK ? 1000 : 6000; // how long the result of a deal stays up
const tensText = (n) => `${n} ${n === 1 ? 'ten' : 'tens'}`, tricksText = (n) => `${n} ${n === 1 ? 'trick' : 'tricks'}`;

export default function start(ctx) {
  const P = ctx.players;
  const g = M.newGame(Math.random, QUICK ? 5 : 13, QUICK ? 1 : M.NEED);
  const ui = tvTricks(ctx, 'mk', 'Partners sit across from each other. Follow the suit that was led if you can. The first card that cannot follow suit makes its suit the trump. The pair that takes more of the four tens wins the deal; with two tens each, the pair with more tricks. The first pair to win two deals wins.', 'Deals won');
  let note = '', timer = 0, pause = false;
  const pairName = (pair) => `${P[pair].name} and ${P[pair + 2].name}`;

  function viewOf(i) {
    const mine = M.pairOf(i), tens = M.tensOf(g), tricks = M.tricksOf(g);
    return {
      you: i, hand: g.hand.hands[i], can: pause ? [] : T.legal(g.hand, i), turn: g.phase === 'play' && !pause ? g.hand.turn : null,
      phase: g.phase, trump: g.hand.trump, partner: P[(i + 2) % 4].name, tens: [tens[mine], tens[1 - mine]], tricks: [tricks[mine], tricks[1 - mine]],
      wins: [g.wins[mine], g.wins[1 - mine]], won: g.result ? g.result.pair === mine : null, deal: g.deal, note,
    };
  }

  function update(text) {
    note = text;
    ui.say.textContent = text;
    const still = pause || g.phase === 'scored', tens = M.tensOf(g), tricks = M.tricksOf(g);
    ui.facts([['Deal', String(g.deal)], ['Trump', g.hand.trump === null ? 'Not cut yet' : suitText(g.hand.trump)],
      ...[0, 1].map((pair) => [pairName(pair), `${tensText(tens[pair])} \u00B7 ${tricksText(tricks[pair])}`])]);
    ui.trick(P, g.hand, still, (who) => {
      if (!still || g.hand.last?.winner !== who) return null;
      const n = g.hand.last.trick.filter(([, card]) => M.isTen(card)).length;
      return n ? `Takes ${n === 1 ? 'a ten' : tensText(n)}` : 'Takes the trick';
    });
    ui.list.replaceChildren(...[0, 2, 1, 3].map((i) => rosterRow(P[i], { now: !still && g.hand.turn === i, pts: g.wins[M.pairOf(i)], tag: `With ${P[(i + 2) % 4].name}` })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  // A card is down. A trick that is full stays on the table for a moment; after the last one the deal is settled.
  function played(who, card, res) {
    const cut = res.cut ? ` ${P[who].name} cannot follow suit: ${SUITS[g.hand.trump]} are trump now.` : '';
    if (!res.done) { ctx.sound.play(res.cut ? 'burst' : 'tick'); return update(`${P[who].name} plays the ${cardName(card)}.${cut}`); }
    const n = g.hand.last.trick.filter(([, c]) => M.isTen(c)).length;
    ctx.sound.play(n ? 'win' : 'pickup');
    pause = true;
    update(`${P[res.winner].name} takes the trick${n ? ` and ${n === 1 ? 'a ten' : tensText(n)} with it` : ''}.${cut}`);
    timer = setTimeout(() => {
      pause = false;
      if (g.phase !== 'scored') return update(`${P[res.winner].name} leads.`);
      const r = g.result, how = r.mendikot ? 'all four tens: a mendikot!' : r.tens[0] === r.tens[1] ? `${tricksText(r.tricks[r.pair])}, with the tens shared.` : `${tensText(r.tens[r.pair])}.`;
      ctx.sound.play(g.over ? 'win' : 'start');
      update(`${pairName(r.pair)} win deal ${g.deal} with ${how}${g.over ? ' That is the game.' : ''}`);
      timer = setTimeout(() => {
        if (g.over) return ctx.end([0, 1].sort((a, b) => g.wins[b] - g.wins[a]).map((pair) => [P[pair].id, P[pair + 2].id]),
          statsFor(P, (p, i) => ({ 'Deals won': g.wins[M.pairOf(i)], Tens: g.tens[i], Tricks: g.tricks[i] })));
        M.nextDeal(g);
        update(`Deal ${g.deal}. ${P[g.hand.turn].name} leads.`);
      }, SHOW_MS);
    }, TRICK_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || pause) return;
    const res = M.play(g, who, msg.play);
    if (res) played(who, msg.play, res);
  });

  update(`${pairName(0)} play ${pairName(1)}. ${P[g.hand.turn].name} leads.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      const out = pause ? null : M.skip(g);
      if (out) played(out.who, out.card, out.res);
    },
    stop() { clearTimeout(timer); },
  };
}
