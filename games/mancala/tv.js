// Mancala on the TV: the wooden board, the seeds in every pit and the two stores. The players sow on their phones.
import { h, token, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable } from '../../kit/board.js';
import * as M from './rules.js';

const NS = 'http://www.w3.org/2000/svg';
const HOLLOW = '#8b6b52', SEED = '#f6efdd', INK = '#1c1a16';

function el(tag, attrs) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
// Points round the middle of a pit 100 wide: `far` from it, at the given angles. even(n): n angles, evenly spread.
const ring = (far, turns) => turns.map((a) => [50 + far * Math.cos(a * Math.PI / 180), 50 + far * Math.sin(a * Math.PI / 180)]);
const even = (n) => Array.from({ length: n }, (_, i) => (n % 2 ? -90 : 180 / n - 90) + i * 360 / n);

// Where n seeds lie in a pit. Up to six sit close together in a ring. From seven on, one lies in the middle, six
// round it and the rest in the gaps outside. A pit with more than 13 shows 13: the number beside it tells the rest.
const FULL = [[50, 50], ...ring(20, even(6)), ...ring(34.7, [30, 210, 150, 330, 90, 270])];
const spots = (n) => (n === 1 ? [[50, 50]] : n <= 6 ? ring(10 / Math.sin(Math.PI / n), even(n)) : FULL.slice(0, n));
// A store is 100 wide and 190 high. Its seeds pile up from the bottom, in rows of four and three.
const PILE = Array.from({ length: 10 }, (_, row) => (row % 2 ? [30, 50, 70] : [20, 40, 60, 80]).map((x) => [x, 178 - row * 17.5])).flat();

function seeds(box, at) {
  const svg = el('svg', { viewBox: box, 'aria-hidden': 'true' });
  for (const [x, y] of at) svg.append(el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 8.5, fill: SEED }));
  return svg;
}

export default function start(ctx) {
  const P = ctx.players;
  const s = M.newGame(QUICK ? 1 : 4);
  const board = h('div', { class: 'man-board', role: 'img', 'aria-label': 'The board. The line beside it says what is happening.' });
  const ui = tvTable(ctx, 'man', board, 'Pick one of your pits. Its seeds are sown one by one, anticlockwise, into the pits and your own store. End in your store and you go again. End in an empty pit of your own and you capture the seeds across from it. Most seeds in the store wins.');
  let note = '', did = null, timer = 0;
  const captured = [0, 0], extra = [0, 0]; // for the results screen

  const viewOf = (i) => ({ pits: s.pits, turn: s.over ? null : s.turn, you: i, last: s.last, did, note });

  // The board as the sofa sees it: player 0 has the bottom row and the store on the right.
  function draw() {
    const count = (i) => h('span', { class: 'man-n', text: String(s.pits[i]) });
    const pit = (i, far) => {
      const hollow = seeds('0 0 100 100', spots(s.pits[i]));
      hollow.prepend(el('circle', { cx: 50, cy: 50, r: 46, fill: HOLLOW, stroke: INK, 'stroke-width': i === s.last ? 6 : 0 })); // an ink edge: the pit just sown
      return h('div', { class: `man-pit ${far ? 'far' : 'near'}` }, far ? [count(i), hollow] : [hollow, count(i)]);
    };
    const side = (who) => h('p', { class: `man-side ${who ? 'far' : 'near'}${!s.over && s.turn === who ? ' now' : ''}` }, token(P[who].token, P[who].name), h('span', { text: P[who].name }));
    const store = (who) => h('div', { class: `man-store ${who ? 'far' : 'near'}` }, count(M.store(who)), seeds('0 0 100 190', PILE.slice(0, s.pits[M.store(who)])));
    board.replaceChildren(side(1), store(1), ...[12, 11, 10, 9, 8, 7].map((i) => pit(i, true)), store(0), ...[0, 1, 2, 3, 4, 5].map((i) => pit(i, false)), side(0));
  }

  function update(text) {
    note = text;
    ui.say.textContent = text;
    draw();
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: !s.over && s.turn === i, tag: !s.over && s.turn === i ? 'Turn' : '', pts: s.pits[M.store(i)] })));
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  const turnText = () => `${P[s.turn].name} picks a pit.`;

  ctx.onInput((id, msg) => {
    const who = P.findIndex((p) => p.id === id);
    const res = msg && typeof msg === 'object' ? M.sow(s, who, msg.pit) : null;
    if (!res) return;
    did = { who, ...res };
    captured[who] += res.captured;
    if (res.again && !s.over) extra[who]++;
    const told = M.story({ ...res, again: res.again && !s.over }, P[who].name); // nobody goes again once the game is over
    if (!s.over) {
      ctx.sound.play(res.again || res.captured ? 'pickup' : 'tick');
      return update(res.again ? told : `${told} ${turnText()}`);
    }
    const [a, b] = M.score(s), kept = res.swept.seeds;
    ctx.sound.play('win');
    update(`${told} One side is empty${kept ? `, so ${P[res.swept.who].name} keeps the ${kept} still on the board` : ''}. ${s.winner == null ? `It is a draw, ${a} each.` : `${P[s.winner].name} wins ${Math.max(a, b)} to ${Math.min(a, b)}.`}`);
    timer = setTimeout(() => ctx.end(rankBy(P.map((p, i) => [p.id, M.score(s)[i]])),
      statsFor(P, (p, i) => ({ Seeds: M.score(s)[i], Captured: captured[i], 'Extra turns': extra[i] }))), 3000);
  });

  update(turnText());
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!s.over) { M.pass(s); update(turnText()); } },
    stop() { clearTimeout(timer); },
  };
}
