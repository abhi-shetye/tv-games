// Snakes and Ladders on the TV: the board, the die and whose turn it is. Everyone rolls on their phone.
import { h, token, rosterRow, QUICK } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import { tvTable, grid } from '../../kit/board.js';
import { die } from '../../kit/die.js';
import * as S from './rules.js';

const NS = 'http://www.w3.org/2000/svg';
const NUDGE = [[-0.22, -0.22], [0.22, 0.22], [0.22, -0.22], [-0.22, 0.22], [0, -0.3], [0, 0.3]];

function el(tag, attrs) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
const mid = (n) => { const [c, r] = S.spot(n); return [c + 0.5, r + 0.5]; };

// The ladders and snakes, drawn over the squares in units of one square.
function art() {
  const svg = el('svg', { viewBox: '0 0 10 10', class: 'sl-art', 'aria-hidden': 'true' });
  for (const [a, b] of S.LADDERS) {
    const [x1, y1] = mid(a), [x2, y2] = mid(b), len = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, px = -uy * 0.17, py = ux * 0.17;
    let d = `M${x1 + px} ${y1 + py}L${x2 + px} ${y2 + py}M${x1 - px} ${y1 - py}L${x2 - px} ${y2 - py}`;
    for (let t = 0.3; t < len - 0.2; t += 0.42) d += `M${x1 + ux * t + px} ${y1 + uy * t + py}L${x1 + ux * t - px} ${y1 + uy * t - py}`;
    svg.append(el('path', { d, fill: 'none', stroke: '#1c1a16', 'stroke-width': 0.13, 'stroke-linecap': 'round' }));
    svg.append(el('path', { d, fill: 'none', stroke: '#b89468', 'stroke-width': 0.07, 'stroke-linecap': 'round' }));
  }
  for (const [a, b] of S.SNAKES) {
    const [x1, y1] = mid(a), [x2, y2] = mid(b), len = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, waves = Math.max(1, Math.round(len / 1.6));
    let d = '';
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, bend = Math.sin(t * waves * Math.PI * 2) * 0.24 * Math.sin(t * Math.PI);
      d += `${i ? 'L' : 'M'}${(x1 + (x2 - x1) * t - uy * bend).toFixed(3)} ${(y1 + (y2 - y1) * t + ux * bend).toFixed(3)}`;
    }
    svg.append(el('path', { d, fill: 'none', stroke: '#1c1a16', 'stroke-width': 0.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    svg.append(el('path', { d, fill: 'none', stroke: '#2e765a', 'stroke-width': 0.22, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    svg.append(el('path', { d, fill: 'none', stroke: '#f6efdd', 'stroke-width': 0.05, 'stroke-dasharray': '0.12 0.2' }));
    svg.append(el('circle', { cx: x1, cy: y1, r: 0.2, fill: '#2e765a', stroke: '#1c1a16', 'stroke-width': 0.04 })); // the head, on the higher square
    for (const side of [-1, 1]) svg.append(el('circle', { cx: x1 - uy * 0.08 * side, cy: y1 + ux * 0.08 * side, r: 0.04, fill: '#f6efdd' }));
  }
  return svg;
}

export default function start(ctx) {
  const P = ctx.players;
  const s = S.newGame(P.length, QUICK ? 30 : S.LAST);
  const shown = [...s.at]; // where each piece stands on screen: it stops on the square it rolled to before a snake or ladder moves it
  let need = 'roll', roll = null, line = '', timer = 0, over = false;
  const ladders = P.map(() => 0), snakes = P.map(() => 0); // climbed and slid down, by player

  const board = grid(10, 10, 'The board. The line beside it says what is happening.', { tv: true });
  board.paint((r, c) => {
    const n = (9 - r) * 10 + ((9 - r) % 2 ? 9 - c : c) + 1;
    return { cls: (r + c) % 2 ? 'dark' : null, kids: String(n) };
  });
  const pieces = P.map((p) => h('div', { class: 'ludo-piece' }, token(p.token, p.name)));
  const dieBox = h('div', {});
  const ui = tvTable(ctx, 'sl', [board.el, art(), pieces], 'A ladder lifts you and a snake drops you. A six rolls again. The first to reach the last square wins.');
  ui.side.append(dieBox);

  const cur = () => P[s.turn];
  const later = (ms, fn) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const viewOf = (i) => ({ turn: cur().id, need, roll, line, over, at: s.at[i], last: s.last });

  function update(text) {
    if (text != null) line = text;
    ui.say.textContent = line;
    dieBox.replaceChildren(die(roll));
    ui.list.replaceChildren(...P.map((p, i) => rosterRow(p, { now: i === s.turn && !over, tag: i === s.turn && !over ? 'Turn' : '', pts: s.at[i] })));
    const crowd = new Map();
    shown.forEach((n, i) => {
      const nth = crowd.get(n) ?? 0;
      crowd.set(n, nth + 1);
      const shared = shown.filter((o) => o === n).length > 1;
      const [c, r] = S.spot(n), [dx, dy] = shared ? NUDGE[nth % NUDGE.length] : [0, 0];
      pieces[i].style.left = `${(c + 0.5 + dx) * 10}%`;
      pieces[i].style.top = `${(r + 0.5 + dy) * 10}%`;
      pieces[i].className = `ludo-piece${shared ? ' crowd' : ''}`;
    });
    P.forEach((p, i) => ctx.send(p.id, viewOf(i)));
  }

  function turnStart(again) {
    need = 'roll';
    roll = null;
    update(again ? `${cur().name} rolled a six and rolls again.` : `${cur().name}'s turn to roll the die.`);
  }

  function settle(res) {
    if (s.winner == null) return later(1000, () => turnStart(res.again));
    over = true;
    ctx.sound.play('win');
    update(`${P[res.who].name} reaches square ${s.last} and wins.`);
    later(3000, () => ctx.end(rankBy(P.map((p, i) => [p.id, s.at[i]])),
      statsFor(P, (p, i) => ({ Square: s.at[i], Ladders: ladders[i], Snakes: snakes[i] }))));
  }

  // The die is rolled here, never on a phone.
  ctx.onInput((id, msg) => {
    if (over || need !== 'roll' || id !== cur().id || !msg || msg.roll !== 1) return;
    const who = cur();
    roll = 1 + Math.floor(Math.random() * 6);
    need = 'wait';
    const res = S.move(s, roll);
    if (res.jump) (res.jump === 'ladder' ? ladders : snakes)[res.who]++;
    shown[res.who] = res.landed;
    ctx.sound.play('tick');
    if (!res.jump) { update(`${who.name} rolled a ${roll} and moves to square ${res.landed}.`); return settle(res); }
    update(`${who.name} rolled a ${roll} and lands on square ${res.landed}.`);
    later(650, () => {
      shown[res.who] = res.to;
      ctx.sound.play(res.jump === 'ladder' ? 'pickup' : 'skid');
      update(res.jump === 'ladder' ? `${who.name} climbs a ladder to square ${res.to}.` : `${who.name} slides down a snake to square ${res.to}.`);
      settle(res);
    });
  });

  turnStart(false);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (!over && need === 'roll') { S.pass(s); turnStart(false); } },
    stop() { clearTimeout(timer); },
  };
}
