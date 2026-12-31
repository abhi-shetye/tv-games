// What the trick-taking card games look like (Call Break, Hearts, Judgement, Mendikot). On the TV: the news as a
// headline, a few facts (the deal, the trump), the trick with a place for every player, and the scores beside
// them. On a phone: your hand, a row for each suit. The rules are in kit/tricks.js.
import { h, patch, token } from './pieces.js';
import { SUITS, suitOf } from './rules.js';
import { face } from './cards.js';
import { power } from './tricks.js';

// Spade, heart, diamond, club, as text shapes, and a suit with its name: "♠ Spades".
const GLYPHS = ['\u2660\uFE0E', '\u2665\uFE0E', '\u2666\uFE0E', '\u2663\uFE0E'];
export const suitText = (suit) => `${GLYPHS[suit]} ${SUITS[suit][0].toUpperCase()}${SUITS[suit].slice(1)}`;

// Fills ctx.root on the TV. Returns the parts a game writes to: say (the headline), list (an <ol class="roster">),
// facts([[label, text], ...]) and trick(players, hand, still, words).
export function tvTricks(ctx, cls, hint, title = 'Scores') {
  const say = h('p', { class: 'status tk-say', role: 'status' });
  const facts = h('dl', { class: 'tk-facts' });
  const row = h('div', { class: 'tk-trick', role: 'img', 'aria-label': 'The trick: a place for each player, in the order they play. The line above says what is happening.' });
  const list = h('ol', { class: 'roster' });
  ctx.root.append(h('div', { class: `tk ${cls}` },
    h('section', {}, say, facts, row, h('p', { class: 'fine', text: hint })),
    h('section', {}, h('h2', { text: title }), list)));
  return {
    say, list,
    facts(pairs) { facts.replaceChildren(...pairs.map(([label, text]) => h('div', {}, h('dt', { class: 'tag', text: label }), h('dd', { text })))); },
    // still: the trick that was just taken stays on the table (s.last), with its winner marked.
    // words(who): a line under a player's name, in place of "To play" and "Takes the trick".
    // turn: the player who is waited for, when that is not the one to play a card (a bidder).
    trick(P, s, still, words, turn = s.turn) {
      const shown = still && s.last ? s.last.trick : s.trick, n = P.length;
      const first = shown.length ? shown[0][0] : s.turn;
      row.className = `tk-trick${n > 5 ? ' many' : ''}`;
      row.style.setProperty('--n', n);
      row.replaceChildren(...P.map((_, k) => {
        const who = (first + k) % n, p = P[who], played = shown.find(([w]) => w === who);
        const won = still && s.last?.winner === who, now = !still && !s.over && turn === who;
        return h('div', { class: ['tk-play', won && 'won', now && 'now', p.away && 'away'].filter(Boolean).join(' ') },
          played ? face(played[1]) : h('span', { class: 'card none' }),
          h('p', { class: 'who' }, token(p.token, p.name), h('span', { class: 'name', text: p.name })),
          h('p', { class: 'tag', text: words?.(who) ?? (won ? 'Takes the trick' : now ? 'To play' : '') }));
      }));
    },
  };
}

// A phone's hand: a row for each suit, the high cards first. The cards in `can` are buttons that stand out;
// mine = it is your turn, and then the cards you may not play are dimmed.
export function phoneHand(el, cards, can, mine, onPlay) {
  el.classList.toggle('mine', mine);
  const order = [...cards].sort((a, b) => suitOf(a) - suitOf(b) || power(b) - power(a));
  patch(el, JSON.stringify([order, can]), () => SUITS.map((name, suit) => {
    const row = order.filter((card) => suitOf(card) === suit);
    return row.length ? h('div', { class: 'sv-suit', role: 'group', 'aria-label': `Your ${name}` },
      row.map((card) => face(card, { disabled: !can.includes(card), onclick: () => onPlay(card) }))) : null;
  }));
}
