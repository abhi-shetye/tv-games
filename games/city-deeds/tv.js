// City Deeds on the TV: the ring of 28 spaces round the screen, and in the middle what is happening, the dice
// and everyone's money. A game lasts 30 minutes; the round then in play is finished and the richest player wins.
import { h, token, rosterRow, QUICK } from '../../kit/pieces.js';
import { die } from '../../kit/die.js';
import { statsFor } from '../../kit/rules.js';
import * as D from './rules.js';

const CAP_MS = QUICK ? 20_000 : 30 * 60_000;
const BAND = { start: `Collect ${D.GO}`, luck: 'Draw a card', station: 'Station', rest: 'Rest', fee: 'Pay', bonus: 'Collect' };

// Where space i sits on a ring of 10 columns and 6 rows, clockwise from the top left: [column, row].
const spot = (i) => (i <= 9 ? [i + 1, 1] : i <= 14 ? [10, i - 8] : i <= 23 ? [24 - i, 6] : [1, 29 - i]);

export default function start(ctx) {
  const P = ctx.players;
  const s = D.newGame(P.length);
  const cells = D.SPACES.map((sp, i) => {
    const [c, r] = spot(i);
    const band = sp.kind === 'city' ? h('span', { class: `cd-band g${sp.group}`, text: D.GROUPS[sp.group] })
      : h('span', { class: 'cd-band', text: sp.amount ? `${BAND[sp.kind]} ${sp.amount}` : BAND[sp.kind] });
    const note = h('span', { class: 'cd-note' }), here = h('span', { class: 'cd-here' });
    return { el: h('div', { class: `cd-cell k-${sp.kind}`, style: `grid-column:${c};grid-row:${r}` }, band, h('span', { class: 'cd-name', text: sp.name }), note, here), note, here };
  });
  const say = h('p', { class: 'status', role: 'status' });
  const diceBox = h('div', { class: 'cd-dice' }), clock = h('p', { class: 'fine' });
  const list = h('ol', { class: `roster${P.length > 3 ? ' many' : ''}` });
  ctx.root.append(h('div', { class: 'cd' },
    h('div', { class: 'cd-ring', role: 'img', 'aria-label': 'The board: 28 spaces in a ring. The line in the middle says what is happening.' }, cells.map((c) => c.el)),
    h('section', { class: 'cd-mid' }, say, h('div', { class: 'cd-row' }, diceBox, clock), list,
      h('p', { class: 'fine', text: 'Land on a city that is free and you may buy it. Land on someone else\u2019s and you pay rent: more if they hold the whole group, much more with houses. Land on your own and you may build a house.' }))));
  let line = '', dice = null, over = false, ending = 0;
  const until = Date.now() + CAP_MS;

  const cur = () => P[s.turn];
  const name = (i) => D.SPACES[i].name;
  const viewOf = (k) => {
    const here = s.at[k], mine = !over && s.turn === k;
    return {
      turn: over ? null : cur().id, name: cur().name, need: over ? 'over' : s.need, line, dice, money: s.money[k], out: s.out[k], at: name(here), worth: D.worth(s, k),
      offer: mine && s.need === 'buy' ? { name: name(here), cost: D.SPACES[here].price } : mine && s.need === 'build' ? { name: name(here), cost: D.houseCost(here) } : null,
      deeds: D.owned(s, k).map((i) => ({ name: name(i), group: D.SPACES[i].kind === 'city' ? D.GROUPS[D.SPACES[i].group] : 'Station', houses: s.level[i], rent: D.rentOf(s, i) })),
    };
  };

  function paint(text) {
    if (text != null) line = text;
    say.textContent = line;
    cells.forEach((cell, i) => {
      const sp = D.SPACES[i], who = s.owner[i];
      cell.note.replaceChildren(...(sp.price == null ? [] : who == null ? [`Price ${sp.price}`]
        : [token(P[who].token, P[who].name), `Rent ${D.rentOf(s, i)}`, h('span', { class: 'cd-houses' }, Array.from({ length: s.level[i] }, () => h('i')))]));
      cell.here.replaceChildren(...P.filter((_, k) => !s.out[k] && s.at[k] === i).map((p) => token(p.token, p.name)));
      cell.el.classList.toggle('now', !over && s.at[s.turn] === i);
    });
    diceBox.replaceChildren(die(dice?.[0]), die(dice?.[1]));
    list.replaceChildren(...P.map((p, k) => rosterRow(p, {
      now: !over && k === s.turn, pts: s.money[k],
      tag: s.out[k] ? 'Out' : !over && k === s.turn ? 'Turn' : `${D.owned(s, k).length} ${D.owned(s, k).length === 1 ? 'deed' : 'deeds'}`,
    })));
    tick();
    P.forEach((p, k) => ctx.send(p.id, viewOf(k)));
  }

  function tick() {
    const left = until - Date.now();
    clock.textContent = over ? 'The game is over.' : s.last ? 'Time is up. This is the last round.'
      : left > 90_000 ? `${Math.round(left / 60_000)} minutes left.` : 'About a minute left.';
  }

  // After every roll and every answer: is the game over, or who is next?
  function after(text) {
    if (s.need !== 'over') return paint(`${text}${s.need === 'roll' ? ` ${cur().name} rolls next.` : ''}`);
    over = true;
    const best = D.ranking(s)[0].map((who) => P[who].name);
    paint(`${text} The game is over: ${best.join(' and ')} ${best.length > 1 ? 'are' : 'is'} the richest, worth ${D.worth(s, D.ranking(s)[0][0])}.`);
    ctx.sound.play('win');
    ending = setTimeout(() => ctx.end(D.ranking(s).map((group) => group.map((who) => P[who].id)),
      statsFor(P, (p, k) => ({ Worth: D.worth(s, k), Money: s.money[k], Deeds: D.owned(s, k).length }))), QUICK ? 1500 : 6000);
  }

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who !== s.turn || over || !msg || typeof msg !== 'object') return;
    if (msg.roll) {
      const ev = D.roll(s, who);
      if (!ev) return;
      dice = ev.dice;
      const me = P[who].name, sp = D.SPACES[ev.to], bill = ev.bill;
      let text = `${me} rolls ${ev.dice[0]} and ${ev.dice[1]}${ev.passed && !ev.luck ? `, passes Start for ${D.GO}` : ''} and lands on ${ev.luck ? 'Luck' : sp.name}.`;
      if (ev.luck) text += ` The card says: ${ev.luck}`;
      else if (ev.gain) text += ` Collect ${ev.gain}.`;
      if (bill && bill.to != null) text += ` ${bill.paid} rent to ${P[bill.to].name}.`;
      else if (bill && !ev.luck) text += ` Pay ${bill.paid}.`;
      if (bill?.sold.length) text += ` To pay, ${bill.sold.map(name).join(' and ')} ${bill.sold.length > 1 ? 'go' : 'goes'} back to the bank.`;
      if (bill?.bust) text += ` ${me} has nothing left and is out.`;
      if (ev.offer === 'buy') text += ` It is free: ${sp.price} to buy.`;
      if (ev.offer === 'build') text += ` Their own city: a house costs ${D.houseCost(ev.to)}.`;
      if (ev.short) text += ' Not enough money to buy it.';
      ctx.sound.play(bill?.bust ? 'out' : bill ? 'bump' : ev.gain || ev.passed ? 'pickup' : 'tick');
      if (bill && bill.to != null) ctx.send(P[bill.to].id, { ...viewOf(bill.to), buzz: 60 });
      return after(text);
    }
    if (typeof msg.yes !== 'boolean') return;
    const ev = D.answer(s, who, msg.yes);
    if (!ev) return;
    const me = P[who].name, place = name(ev.at);
    if (ev.yes) ctx.sound.play('pickup');
    after(ev.kind === 'buy' ? (ev.yes ? `${me} buys ${place} for ${D.SPACES[ev.at].price}.` : `${me} does not buy ${place}.`)
      : ev.yes ? `${me} builds a house in ${place}. The rent there is now ${D.rentOf(s, ev.at)}.` : `${me} does not build.`);
  });

  const capTimer = setTimeout(() => { if (!over) { D.cap(s); paint(`Time is up. The round is played to its end, then the richest player wins. ${line}`); } }, CAP_MS);
  const clockTimer = setInterval(tick, 5000);
  paint(`Everyone starts with ${D.START_MONEY}. ${cur().name} rolls first.`);

  return {
    sync(id) { const k = P.findIndex((p) => p.id === id); if (k >= 0) ctx.send(id, viewOf(k)); },
    skip() { const who = cur().name; if (!over && D.pass(s)) after(`${who} was skipped.`); },
    stop() { clearTimeout(capTimer); clearInterval(clockTimer); clearTimeout(ending); },
  };
}
