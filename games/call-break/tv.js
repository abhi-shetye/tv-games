// Call Break on the TV: the trick in the middle, and beside it what everyone called, how many tricks they have
// and the scores. Hands stay on the phones, and so do the calls until the last one is in.
import { rosterRow, namesText, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor, cardName } from '../../kit/rules.js';
import { tvTricks, suitText } from '../../kit/tricktable.js';
import * as T from '../../kit/tricks.js';
import * as C from './rules.js';

const TRICK_MS = QUICK ? 300 : 2200; // how long a finished trick stays on the table
const SHOW_MS = QUICK ? 1000 : 6000; // how long the points of a deal stay up

export default function start(ctx) {
  const P = ctx.players;
  const g = C.newGame(P.length, Math.random, QUICK ? 1 : C.DEALS, QUICK ? 3 : undefined);
  const ui = tvTricks(ctx, 'cb', 'Call how many tricks you will take. Follow the suit that was led if you can. Spades are trump: a spade beats every other suit. Make your call to score 10 for each trick you called and 1 for each extra one. Fall short and you lose 10 for each.');
  let note = '', timer = 0, pause = false;

  const viewOf = (i) => ({
    you: i, hand: g.hand.hands[i], can: pause || g.phase !== 'play' ? [] : T.legal(g.hand, i), turn: g.phase === 'play' && !pause ? g.hand.turn : null,
    phase: g.phase, call: g.calls[i], max: g.size, won: g.hand.won[i], gain: g.results?.[i] ?? null, score: g.scores[i], deal: g.deal, deals: g.deals, note,
  });

  function update(text) {
    note = text;
    ui.say.textContent = text;
    const tricks = g.hand.won.reduce((a, b) => a + b, 0);
    ui.facts([['Deal', `${g.deal} of ${g.deals}`], ['Trump', suitText(C.SPADES)], ['Trick', g.phase === 'call' ? `${g.size} to play` : `${Math.min(g.size, tricks + (pause || g.phase === 'scored' ? 0 : 1))} of ${g.size}`]]);
    ui.trick(P, g.hand, pause || g.phase === 'scored');
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, {
      now: g.phase === 'play' && !pause && g.hand.turn === i, pts: g.scores[i],
      tag: g.phase === 'call' ? (g.calls[i] === null ? 'Calling' : 'Has called')
        : g.phase === 'scored' ? `Called ${g.calls[i]}, took ${g.hand.won[i]}: ${g.results[i] > 0 ? '+' : '\u2212'}${Math.abs(g.results[i])}`
          : `Called ${g.calls[i]} \u00B7 has ${g.hand.won[i]}`,
    })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function called() {
    if (g.phase === 'call') return update(note);
    ctx.sound.play('start');
    update(`${namesText(P.map((p, i) => `${p.name} calls ${g.calls[i]}`))}. ${P[g.hand.turn].name} leads.`);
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
      const made = P.filter((p, i) => g.results[i] > 0).map((p) => p.name);
      ctx.sound.play(g.over ? 'win' : 'start');
      update(`Deal ${g.deal} is over. ${!made.length ? 'Nobody made their call.' : made.length === P.length ? 'Everyone made their call.' : `${namesText(made)} made ${made.length > 1 ? 'their calls' : 'the call'}.`}`);
      timer = setTimeout(() => {
        if (g.over) return ctx.end(rankBy(P.map((p, i) => [p.id, g.scores[i]])), statsFor(P, (p, i) => ({ Points: g.scores[i], 'Calls made': `${g.made[i]} of ${g.deals}`, Tricks: g.tricks[i] })));
        C.nextDeal(g);
        update(`Deal ${g.deal} of ${g.deals}. Look at your cards and make your call.`);
      }, SHOW_MS);
    }, TRICK_MS);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || pause) return;
    if (g.phase === 'call') { if (C.call(g, who, msg.call)) { ctx.sound.play('tick'); called(); } return; }
    const res = C.play(g, who, msg.play);
    if (res) played(who, msg.play, res);
  });

  update(`Deal 1 of ${g.deals}. Look at your cards and make your call.`);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() {
      if (pause) return;
      const out = C.skip(g);
      if (out?.called) called();
      else if (out) played(out.who, out.card, out.res);
    },
    stop() { clearTimeout(timer); },
  };
}
