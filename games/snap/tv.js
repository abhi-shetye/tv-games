// Snap on the TV: cards are turned onto one pile, the newest half over the one before it. The TV never says that
// two cards make a pair: to see it first is the game.
import { h, rosterRow, QUICK } from '../../kit/pieces.js';
import { face } from '../../kit/cards.js';
import { rankBy, statsFor, rankOf } from '../../kit/rules.js';
import { loop } from '../../kit/stage.js';
import { rankName } from '../bluff/rules.js';
import * as R from './rules.js';

export default function start(ctx) {
  const P = ctx.players, byId = new Map(P.map((p) => [p.id, p]));
  const tune = QUICK ? R.QUICK_TUNE : R.TUNE;
  const s = R.newGame(P.map((p) => p.id), performance.now(), tune);
  const cardsText = (n) => `${n} ${n === 1 ? 'card' : 'cards'}`;

  const count = h('p', { class: 'tag' });
  const cards = h('div', { class: 'sn-cards' });
  const say = h('p', { class: 'status', role: 'status', text: 'When the top two cards have the same rank, tap Snap. The first takes the pile.' });
  const list = h('ol', { class: `roster${P.length > 8 ? ' many' : ''}` });
  ctx.root.append(h('div', { class: 'rx sn' },
    h('section', {}, count, h('div', { class: 'rx-field' }, cards), say),
    h('section', {}, h('h2', { text: 'Points' }), list)));

  // ---------- what each phone is told ----------

  // A phone never hears of a pair: the cards are on the TV alone, at one moment for everyone.
  const tell = (id, text, buzz) => ctx.send(id, {
    pts: s.score.get(id), frozen: Math.max(0, Math.round((s.frozen.get(id) ?? 0) - performance.now())), say: text ?? null, buzz: buzz ?? 0,
  });

  // ---------- drawing ----------

  function draw() {
    const now = performance.now(), l = s.last;
    // After a snap the pair stays up for a moment, so everyone sees what was snapped.
    cards.replaceChildren(...(s.pile.length ? s.pile.slice(-2) : l?.cards ?? []).map((c) => face(c)));
    count.textContent = `Pair ${Math.min(s.done + 1, tune.pairs)} of ${tune.pairs}. ${cardsText(s.pile.length)} in the pile`;
    if (l?.wrong) say.textContent = `${byId.get(l.who).name} snapped at no pair: one point off.`;
    else if (l?.got) say.textContent = `${byId.get(l.who).name} snaps the ${rankName(rankOf(l.cards[0]))} and takes ${cardsText(l.got)}.`;
    else if (l) say.textContent = `Nobody snapped the ${rankName(l.missed)}. The pile grows.`;
    list.replaceChildren(...[...P].sort((a, b) => s.score.get(b.id) - s.score.get(a.id))
      .map((p) => rosterRow(p, { tag: (s.frozen.get(p.id) ?? 0) > now ? 'Frozen' : '', pts: s.score.get(p.id) })));
  }

  // ---------- the pile ----------

  const stop = loop(() => {
    const what = R.tick(s, performance.now());
    if (!what) return;
    if (what === 'over') {
      ctx.end(rankBy(s.score), statsFor(P, (p) => ({ Points: s.score.get(p.id), Snaps: s.snaps.get(p.id) ?? 0, 'Wrong snaps': s.wrong.get(p.id) ?? 0 })));
      return;
    }
    ctx.sound.play('tick');
    draw();
  }, () => {});

  // ---------- input from the phones (untrusted: the rules check everything) ----------

  ctx.onInput((id, msg) => {
    if (!msg || msg.snap !== 1) return;
    const what = R.snap(s, id, performance.now());
    if (!what) return;
    ctx.sound.play(what === 'snap' ? 'win' : 'bump');
    draw();
    if (what === 'wrong') { tell(id, `No pair! One point off. Wait ${Math.round(tune.frozen / 1000)} seconds.`, 200); return; }
    for (const p of P) tell(p.id, p.id === id ? `Snap! You take ${cardsText(s.last.got)}.` : `${byId.get(id).name} was first.`, p.id === id ? 60 : 0);
  });

  draw();
  return {
    sync(id) { if (s.score.has(id)) tell(id); },
    stop,
  };
}
