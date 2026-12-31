// Bluff on the TV: the pile, the last claim and how many cards everyone holds. Hands stay on the phones.
import { h, token } from '../../kit/pieces.js';
import * as B from './rules.js';
import { statsFor } from '../../kit/rules.js';
import { face, back } from '../../kit/cards.js';

const WAIT_MS = 2500; // after a play, the others get at least this long to call before the next player may play
const OUT_MS = 8000; // time to call a player's final cards before they win
const SHOW_MS = 5000; // how long the result of a call stays up

export default function start(ctx) {
  const P = ctx.players;
  const s = B.newGame(P.map((p) => p.id));
  const name = (id) => P.find((p) => p.id === id)?.name ?? 'Someone';
  const cards = (n) => `${n} ${n === 1 ? 'card' : 'cards'}`;
  let playAt = 0, shown = null, timer = 0, over = false;
  const tally = Object.fromEntries(P.map((p) => [p.id, { bluffs: 0, calls: 0, right: 0 }]));

  const say = h('p', { class: 'status', role: 'status' });
  const pileCards = h('div', { class: 'cards stack' }), pileNote = h('p', { class: 'big' });
  const lastCards = h('div', { class: 'cards played' }), lastNote = h('p', { class: 'big' });
  const wantCards = h('div', { class: 'cards' }), wantNote = h('p', { class: 'big' });
  const list = h('ol', { class: 'tv-seats bluff-seats' });
  const zone = (title, ...kids) => h('div', { class: 'bluff-zone' }, h('h2', { class: 'tag', text: title }), kids);
  ctx.root.append(h('div', { class: 'bluff' },
    say,
    h('div', { class: 'bluff-table' }, zone('The pile', pileCards, pileNote), zone('Last play', lastCards, lastNote), zone('Claim next', wantCards, wantNote)),
    list));

  // ---------- what each phone is told ----------

  const viewOf = (id) => ({
    hand: s.hands[id], turn: B.toPlay(s), rank: B.needRank(s), pile: s.pile.length,
    last: s.last && { by: s.last.by, n: s.last.cards.length, rank: s.last.rank },
    wait: Math.max(0, playAt - Date.now()), out: B.goingOut(s), shown, winner: s.winner,
  });

  function update(buzzId) {
    const next = B.toPlay(s), rank = B.needRank(s);
    // The stack and its count are the whole pile, the last play included: that is what a lost call costs.
    const all = s.pile.length;
    pileCards.replaceChildren(...(all ? Array.from({ length: Math.min(5, all) }, back) : [h('span', { class: 'card none', 'aria-hidden': 'true' })]));
    pileNote.textContent = cards(all);

    if (shown) {
      lastCards.replaceChildren(...shown.cards.map((card) => face(card)));
      lastNote.textContent = shown.lied ? `A bluff. Not all ${B.rankName(shown.rank)}.` : `Honest: ${cards(shown.cards.length)}, as claimed.`;
    } else if (s.last) {
      lastCards.replaceChildren(...s.last.cards.map(back));
      lastNote.textContent = `${name(s.last.by)}: ${s.last.cards.length} ${B.rankName(s.last.rank, s.last.cards.length)}`;
    } else {
      lastCards.replaceChildren(h('span', { class: 'card none', 'aria-hidden': 'true' }));
      lastNote.textContent = 'Nothing to call';
    }

    wantCards.replaceChildren(h('span', { class: 'card want', 'aria-hidden': 'true', text: B.RANKS[rank] }));
    wantNote.textContent = over ? '' : `${name(next)}: ${B.rankName(rank)}`;

    say.textContent = s.winner ? `${name(s.winner)} is out of cards and wins.`
      : shown ? `${name(shown.caller)} called bluff on ${name(shown.accused)}. ${shown.lied ? 'It was a bluff.' : 'It was the truth.'} ${name(shown.loser)} takes ${cards(shown.took)}.`
      : B.goingOut(s) ? `${name(s.last.by)} played their last cards as ${B.rankName(s.last.rank, s.last.cards.length)}. Call bluff now, or ${name(s.last.by)} wins.`
      : s.last ? `${name(s.last.by)} played ${cards(s.last.cards.length)} as ${B.rankName(s.last.rank, s.last.cards.length)}. Call bluff on your phone, or ${name(next)} plays ${B.rankName(rank)}.`
      : `${name(next)} plays 1 to 4 cards as ${B.rankName(rank)}.`;

    list.replaceChildren(...P.map((p) => {
      const turn = p.id === next && !over;
      return h('li', { class: [turn && 'now', p.away && 'away'].filter(Boolean).join(' ') || null },
        token(p.token, p.name), h('span', { class: 'name', text: p.name }),
        h('span', { class: 'count', text: cards(s.hands[p.id].length) }),
        h('span', { class: 'tag', text: [turn && 'Turn', p.away && 'Away'].filter(Boolean).join(' · ') }));
    }));
    for (const p of P) ctx.send(p.id, p.id === buzzId ? { ...viewOf(p.id), buzz: 200 } : viewOf(p.id));
  }

  function finish() {
    over = true;
    shown = null;
    update();
    timer = setTimeout(() => ctx.end(B.ranking(s), statsFor(P, (p) => (
      { 'Cards left': s.hands[p.id].length, Bluffs: tally[p.id].bluffs, 'Good calls': `${tally[p.id].right} of ${tally[p.id].calls}` }))), 3000);
  }

  // ---------- input from the phones (untrusted: the rules check every card) ----------

  ctx.onInput((id, msg) => {
    if (over || shown || !msg || typeof msg !== 'object') return;
    if (msg.call) {
      const result = B.call(s, id);
      if (!result) return;
      clearTimeout(timer);
      shown = result;
      tally[id].calls++;
      if (result.lied) tally[id].right++;
      ctx.sound.play(result.lied ? 'out' : 'bump');
      update(result.loser);
      timer = setTimeout(() => {
        if (s.winner) return finish();
        shown = null;
        playAt = 0;
        update();
      }, SHOW_MS);
    } else if (msg.play) {
      if (Date.now() < playAt || !B.play(s, id, msg.play)) return;
      playAt = Date.now() + WAIT_MS;
      if (s.last.cards.some((card) => B.rankOf(card) !== s.last.rank)) tally[id].bluffs++;
      ctx.sound.play('tick');
      if (B.goingOut(s)) timer = setTimeout(() => { B.settle(s); finish(); }, OUT_MS);
      update();
    }
  });

  update();
  return {
    sync(id) { if (Object.hasOwn(s.hands, id)) ctx.send(id, viewOf(id)); },
    skip() { if (!over && !shown && B.skip(s)) { playAt = 0; update(); } },
    stop() { clearTimeout(timer); },
  };
}
