// Judgement on the TV: the trick in the middle with everyone's bid under their name, and beside it the bids, the
// tricks and the scores. Hands stay on the phones.
import { rosterRow, namesText, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor, cardName, SUITS } from '../../kit/rules.js';
import { tvTricks, suitText } from '../../kit/tricktable.js';
import * as T from '../../kit/tricks.js';
import * as J from './rules.js';

const TRICK_MS = QUICK ? 300 : 2200; // how long a finished trick stays on the table
const SHOW_MS = QUICK ? 1000 : 6000; // how long the points of a deal stay up

export default function start(ctx) {
  const P = ctx.players;
  const g = J.newGame(P.length, Math.random, QUICK ? [2, 1] : J.SIZES);
  const ui = tvTricks(ctx, 'jd', 'Bid in turn how many tricks you will take. The last to bid may not make the bids add up to the number of tricks. Take exactly what you bid to score 10 and your bid; anything else scores nothing. Each deal has one card fewer and a new trump, and the last deal has no trump.');
  let note = '', timer = 0, pause = false;
  const deals = g.sizes.length;

  const viewOf = (i) => ({
    you: i, hand: g.hand.hands[i], can: pause || g.phase !== 'play' ? [] : T.legal(g.hand, i), turn: g.phase === 'play' && !pause ? g.hand.turn : null,
    phase: g.phase, bid: g.bids[i], bids: J.bidsFor(g, i), bidding: g.phase === 'bid' && g.bidder === i, size: g.size, trump: g.trump,
    won: g.hand.won[i], gain: g.results?.[i] ?? null, score: g.scores[i], deal: g.deal, deals, note,
  });
  const cardsText = (n) => `${n} ${n === 1 ? 'card' : 'cards'} each`;
  const opening = () => `Deal ${g.deal} of ${deals}: ${cardsText(g.size)}, and ${g.trump === null ? 'no trump' : `${SUITS[g.trump]} are trump`}. ${P[g.bidder].name} bids first.`;

  function update(text) {
    note = text;
    ui.say.textContent = text;
    const still = pause || g.phase === 'scored', bidding = g.phase === 'bid';
    ui.facts([['Deal', `${g.deal} of ${deals}`], ['Trump', g.trump === null ? 'None' : suitText(g.trump)], ['Cards', cardsText(g.size)]]);
    ui.trick(P, g.hand, still, (who) => (still && g.hand.last?.winner === who ? 'Takes the trick'
      : bidding ? (g.bids[who] !== null ? `Bids ${g.bids[who]}` : who === g.bidder ? 'To bid' : '') : null), bidding ? g.bidder : undefined);
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, {
      now: !still && (bidding ? g.bidder : g.hand.turn) === i, pts: g.scores[i],
      tag: g.phase === 'scored' ? `Bid ${g.bids[i]}, took ${g.hand.won[i]}: ${g.results[i] ? `+${g.results[i]}` : 'nothing'}`
        : g.bids[i] === null ? (g.bidder === i ? 'Bidding' : '') : bidding ? `Bids ${g.bids[i]}` : `Bid ${g.bids[i]} \u00B7 has ${g.hand.won[i]}`,
    })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function bade(who, n) {
    ctx.sound.play(g.phase === 'play' ? 'start' : 'tick');
    const said = `${P[who].name} bids ${n}.`;
    if (g.phase === 'bid') return update(`${said} ${P[g.bidder].name} bids next.`);
    const all = g.bids.reduce((a, b) => a + b, 0);
    update(`${said} The bids add up to ${all} for ${g.size} ${g.size === 1 ? 'trick' : 'tricks'}. ${P[g.hand.turn].name} leads.`);
  }

  // A card is down. A trick that is full stays on the table for a moment; after the last one the deal is scored.
  function played(who, card, res) {
    ctx.sound.play(res.done ? 'pickup' : 'tick');
    if (!res.done) return update(`${P[who].name} plays the ${cardName(card)}.`);
    pause = true;
    update(`${P[res.winner].name} takes the trick with the ${cardName(g.hand.last.trick.find(([w]) => w === res.winner)[1])}.`);
    timer = setTimeout(() => {
      pause = false;
      if (g.phase !== 'scored') return update(`${P[res.winner].name} leads.`);
      const made = P.filter((p, i) => g.results[i]).map((p) => p.name);
      ctx.sound.play(g.over ? 'win' : 'start');
      update(`Deal ${g.deal} is over. ${made.length ? `${namesText(made)} took exactly what they bid.` : 'Nobody took exactly what they bid.'}`);
      timer = setTimeout(() => {
        if (g.over) return ctx.end(rankBy(P.map((p, i) => [p.id, g.scores[i]])), statsFor(P, (p, i) => ({ Points: g.scores[i], 'Bids made': `${g.made[i]} of ${deals}`, Tricks: g.tricks[i] })));
        J.nextDeal(g);
        update(opening());
      }, SHOW_MS);
    }, TRICK_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || pause) return;
    if (g.phase === 'bid') { if (J.bid(g, who, msg.bid)) bade(who, msg.bid); return; }
    const res = J.play(g, who, msg.play);
    if (res) played(who, msg.play, res);
  });

  update(opening());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      const out = pause ? null : J.skip(g);
      if (out?.res) played(out.who, out.card, out.res);
      else if (out) bade(out.who, out.bid);
    },
    stop() { clearTimeout(timer); },
  };
}
