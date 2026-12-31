// Tambola on the TV: the caller. A new number every few seconds, the board of all 90, and the prizes.
import { h, token, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable, grid } from '../../kit/board.js';
import * as T from './rules.js';

const CALL_MS = QUICK ? 200 : 6000; // one number every so often
const LAST_MS = QUICK ? 2500 : 20000; // after the 90th number, this long to claim what is left

export default function start(ctx) {
  const P = ctx.players;
  const s = T.newGame(P.length);
  const board = grid(9, 10, 'The board of all 90 numbers. The line beside it says the number just called.', { tv: true, cls: 'tb' });
  const ui = tvTable(ctx, 'tb', board.el, 'Mark each number you have on your phone. Claim a prize as soon as your marks earn it: the first right claim takes it. The full house ends the game.');
  const now = h('p', { class: 'tb-now', 'aria-hidden': 'true' }), before = h('p', { class: 'fine' });
  ui.side.append(now, before);
  let note = '', timer = 0, ending = 0;

  const viewOf = (i) => ({
    ticket: s.tickets[i], marks: s.marks[i], called: s.called, can: T.open(s, i), you: i, points: T.scores(s)[i], over: s.over,
    won: T.PRIZES.map(([key]) => (s.won[key] == null ? null : P[s.won[key]].name)), note,
  });

  // ponytail: the number is read out by the TV browser's own voice, if it has one and the sound is on. No voice
  // file is shipped; a TV without a voice only plays the tick.
  function say(n) {
    ctx.sound.play('tick');
    try {
      if (!ctx.sound.on || ctx.sound.muted || !window.speechSynthesis) return;
      speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance(String(n)));
    } catch { /* no voice: the number is on the screen */ }
  }

  function update(text, only) {
    note = text;
    ui.say.textContent = text;
    const last = s.called[s.called.length - 1];
    now.textContent = last ?? '';
    before.textContent = s.called.length > 1 ? `Before it: ${s.called.slice(-6, -1).reverse().join(', ')}. ${s.called.length} of 90 called.` : 'The numbers called just before show here.';
    board.paint((r, c) => { const n = r * 10 + c + 1; return { cls: [s.called.includes(n) ? 'on' : '', n === last ? 'last' : ''].join(' ').trim() || null, kids: String(n) }; });
    ui.list.replaceChildren(...T.PRIZES.map(([key, name, pts]) => {
      const p = s.won[key] == null ? null : P[s.won[key]];
      return h('li', { class: p ? null : 'open' }, p ? token(p.token, p.name) : h('span', {}), h('span', { class: 'name', text: name }), h('span', { class: 'tag', text: p ? p.name : 'Open' }), h('span', { class: 'pts', text: `+${pts}` }));
    }));
    P.forEach((p, i) => { if (only == null || only === i) ctx.send(p.id, viewOf(i)); });
  }

  function finish(text) {
    clearInterval(timer);
    clearTimeout(ending);
    s.over = true;
    ctx.sound.play('win');
    update(text);
    ending = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, T.scores(s)[i]])), statsFor(P, (p, i) => (
      { Points: T.scores(s)[i], Prizes: Object.values(s.won).filter((w) => w === i).length, Marked: `${s.marks[i].length} of 15` }))), QUICK ? 1500 : 6000);
  }

  timer = setInterval(() => {
    const n = T.call(s);
    if (n == null) return;
    say(n);
    update(`Number ${n}.`);
    if (!s.bag.length) ending = setTimeout(() => finish('All 90 numbers are out. The game is over.'), LAST_MS);
  }, CALL_MS);

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    if (who < 0 || !msg || typeof msg !== 'object' || s.over) return;
    if (msg.mark != null) { if (T.mark(s, who, msg.mark)) ctx.send(id, viewOf(who)); return; }
    if (typeof msg.claim !== 'string' || !T.claim(s, who, msg.claim)) return;
    const prize = T.PRIZES.find(([key]) => key === msg.claim);
    ctx.sound.play('pickup');
    if (s.over) return finish(`${P[who].name} has a full house and ends the game!`);
    update(`${P[who].name} claims the ${prize[1].toLowerCase()}: ${prize[2]} ${prize[2] === 1 ? 'point' : 'points'}.`);
  });

  update('Get your ticket ready. The first number is coming.');
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    stop() { clearInterval(timer); clearTimeout(ending); try { window.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } },
  };
}
