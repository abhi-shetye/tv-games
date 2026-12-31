// Twenty-One on a phone: your cards and what they count, the dealer's open card, and two big buttons.
// The buttons fire when the finger lands. After the hand the top line says what you won or lost.
import { h, patch, countdown } from '../../kit/pieces.js';
import { face, back } from '../../kit/cards.js';

export default function start(ctx) {
  const say = h('p', { class: 'game-say', role: 'status', text: 'Dealing the cards.' });
  const clock = countdown();
  const mine = h('div', { class: 'to-mine cards', role: 'group', 'aria-label': 'Your cards' });
  const sums = h('div', { class: 'to-sums' });
  const foot = h('p', { class: 'fine' });
  let v = null, seen = '';

  const playing = () => !!v && !v.done && v.state === 'play';
  const key = (label, what) => ctx.pads.press(label, () => { if (playing()) ctx.send({ do: what }); }, 'to-key');
  const keys = [key('Hit', 'hit'), key('Stand', 'stand')];
  ctx.root.append(h('div', { class: 'to-pad' },
    h('div', { class: 'game-head' }, say, clock.el), mine, sums, h('div', { class: 'to-keys' }, keys.map((k) => k.el)), foot));

  function news() {
    if (!v.done) {
      return v.state === 'play' ? `Hit or stand? You have ${v.total}.` : v.state === 'bust' ? `Bust with ${v.total}. You lose ${v.bet}.`
        : v.natural ? '21 with two cards! Wait for the dealer.' : `You stand on ${v.total}. Wait for the dealer.`;
    }
    const theirs = v.dealerTotal > 21 ? 'The dealer is bust.' : `The dealer has ${v.dealerTotal}.`;
    return v.result === 'bust' ? `Bust with ${v.total}. You lose ${-v.gain}.`
      : v.result === 'natural' ? `21 with two cards. You win ${v.gain}.`
        : v.result === 'win' ? `${theirs} You win ${v.gain}.`
          : v.result === 'push' ? `Stand-off: you both have ${v.total}. Your bet comes back.` : `${theirs} You lose ${-v.gain}.`;
  }

  function render() {
    const live = playing();
    clock.set(live ? v.ms : 0);
    say.textContent = news();
    patch(mine, JSON.stringify([v.hand, v.cards]), () => v.cards.map((c) => face(c)));
    patch(sums, JSON.stringify([v.hand, v.total, v.dealer]), () => [
      h('p', { class: 'to-sum' }, h('span', { class: 'tag', text: 'You have' }), h('b', { text: String(v.total) })),
      h('div', { class: 'to-sum' }, h('span', { class: 'tag', text: v.done ? `The dealer has ${v.dealerTotal}` : 'The dealer shows' }),
        h('div', { class: 'cards' }, v.dealer.map((c) => face(c)), !v.done && back())),
    ]);
    for (const k of keys) { if (live) k.el.removeAttribute('aria-disabled'); else k.el.setAttribute('aria-disabled', 'true'); }
    foot.textContent = `Hand ${v.hand} of ${v.hands}. You have ${v.chips} chips${v.owes ? ` and owe the house ${v.owes}` : ''}. Every hand is a bet of ${v.bet}.`;
  }

  ctx.onMessage((msg) => {
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.cards) || !Array.isArray(msg.dealer)) return;
    v = msg;
    const now = `${v.hand}${v.done}`;
    if (seen !== now) { seen = now; ctx.buzz(v.done && v.gain < 0 ? 200 : 60); } // a new hand, or its result
    render();
  });

  return { stop() { clock.stop(); keys.forEach((k) => k.destroy()); } };
}
