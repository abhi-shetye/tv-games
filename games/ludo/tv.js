// Ludo on the TV: the board, the die and whose turn it is. Players roll and pick pieces on their phones.
// The board is drawn in each player's own piece colour, so it matches the pieces they chose in the lobby.
import { h, token, tokenInfo, rosterRow } from '../../kit/pieces.js';
import { rankBy, statsFor } from '../../kit/rules.js';
import * as L from './rules.js';
import { die } from '../../kit/die.js';

const NS = 'http://www.w3.org/2000/svg';
const CREAM = '#f6efdd', INK = '#1c1a16', PRINT = '#b3a47c', EMPTY = '#e6dcc0';
// Pieces that share a square are nudged apart.
const NUDGE = [[-0.22, -0.22], [0.22, 0.22], [0.22, -0.22], [-0.22, 0.22], [0, -0.3], [0, 0.3], [-0.3, 0], [0.3, 0]];

function el(tag, attrs, text) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}

// A darker shade of a piece colour, so cream lettering reads on it.
const shade = (hex) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.8).toString(16).padStart(2, '0')).join('')}`;

function drawBoard(svg, s, P) {
  const seat = (corner) => s.corners.indexOf(corner);
  const colour = (corner) => (seat(corner) < 0 ? null : tokenInfo(P[seat(corner)].token).hex);
  svg.append(el('rect', { width: 15, height: 15, rx: 0.25, fill: CREAM }));

  for (let q = 0; q < 4; q++) {
    const hex = colour(q);
    const [x, y] = L.turned([3, 3], q); // the middle of this corner's yard
    svg.append(el('rect', { x: x - 3, y: y - 3, width: 6, height: 6, fill: hex ? shade(hex) : EMPTY }));
    if (hex) {
      svg.append(el('rect', { x: x - 2, y: y - 2, width: 4, height: 4, rx: 0.3, fill: CREAM }));
      svg.append(el('text', { x, y: y - 2.3, 'text-anchor': 'middle', 'font-size': 0.6, 'font-weight': 700, 'font-family': '"Atkinson Hyperlegible", "Segoe UI", sans-serif', fill: CREAM }, P[seat(q)].name));
      for (const pt of L.YARD_SPOTS) {
        const [cx, cy] = L.turned(pt, q);
        svg.append(el('circle', { cx, cy, r: 0.5, fill: 'none', stroke: hex, 'stroke-width': 0.08 }));
      }
    }
    for (let k = 1; k <= 5; k++) { // the home column
      const [cx, cy] = L.turned([k + 0.5, 7.5], q);
      svg.append(el('rect', { x: cx - 0.5, y: cy - 0.5, width: 1, height: 1, fill: hex || EMPTY, stroke: PRINT, 'stroke-width': 0.04 }));
    }
    svg.append(el('polygon', { points: [[6, 6], [6, 9], [7.5, 7.5]].map((pt) => L.turned(pt, q).join(',')).join(' '), fill: hex || EMPTY, stroke: CREAM, 'stroke-width': 0.06 }));
  }

  L.TRACK.forEach(([c, r], i) => {
    const start = i % 13 === 0 ? colour(i / 13) : null;
    svg.append(el('rect', { x: c, y: r, width: 1, height: 1, fill: start || CREAM, stroke: PRINT, 'stroke-width': 0.04 }));
    if (L.SAFE.has(i)) svg.append(el('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.3, fill: 'none', stroke: start ? CREAM : INK, 'stroke-width': 0.07 }));
  });
}

export default function start(ctx) {
  const P = ctx.players; // P[i] plays from corner s.corners[i]
  const s = L.newGame(P.length);
  let need = 'roll', roll = null, moves = [], line = '', timer = 0, over = false;
  const captures = P.map(() => 0); // for the results screen

  const svg = el('svg', { viewBox: '0 0 15 15', role: 'img', 'aria-label': 'The Ludo board. The line beside it says what is happening.' });
  drawBoard(svg, s, P);
  const pieces = P.map((p) => [0, 1, 2, 3].map(() => h('div', { class: 'ludo-piece' }, token(p.token, p.name), h('span', { class: 'n' }))));
  const say = h('p', { class: 'status', role: 'status' });
  const dieBox = h('div', {});
  const list = h('ol', { class: 'roster' });
  ctx.root.append(h('div', { class: 'ludo' },
    h('div', { class: 'ludo-board' }, svg, pieces),
    h('section', {},
      h('div', { class: 'ludo-now' }, dieBox, say),
      list,
      h('p', { class: 'fine', text: 'Roll a six to leave the yard. Land on a rival to send it back. Ringed squares are safe. A six rolls again.' }))));

  const cur = () => P[s.turn];
  const later = (ms, fn) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

  // ---------- what each phone is told ----------

  const preview = (piece) => {
    const from = s.pieces[s.turn][piece], to = L.target(from, roll);
    return { k: piece, from, to, hits: L.hitsAt(s, s.turn, to).length };
  };
  const viewOf = (i) => ({ turn: cur().id, need, roll, line, over, pieces: s.pieces[i], moves: need === 'move' && i === s.turn ? moves.map(preview) : [] });

  // ---------- drawing ----------

  function place() {
    const crowd = new Map();
    const all = [];
    s.pieces.forEach((steps, i) => steps.forEach((step, k) => {
      const [x, y] = L.spot(s.corners[i], step, k);
      const key = `${x},${y}`;
      all.push({ i, k, x, y, key, nth: crowd.get(key) ?? 0 });
      crowd.set(key, (crowd.get(key) ?? 0) + 1);
    }));
    for (const a of all) {
      const shared = crowd.get(a.key) > 1;
      const [dx, dy] = shared ? NUDGE[a.nth % NUDGE.length] : [0, 0];
      const node = pieces[a.i][a.k];
      const pick = need === 'move' && a.i === s.turn && moves.includes(a.k);
      node.style.left = `${((a.x + dx) / 15) * 100}%`;
      node.style.top = `${((a.y + dy) / 15) * 100}%`;
      node.className = `ludo-piece${shared ? ' crowd' : ''}${pick ? ' pick' : ''}`;
      node.lastChild.textContent = pick ? String(a.k + 1) : ''; // the number to tap on the phone
    }
  }

  function update(text, buzz = []) {
    if (text != null) line = text;
    say.textContent = line;
    dieBox.replaceChildren(die(roll));
    list.replaceChildren(...P.map((p, i) => rosterRow(p, {
      now: i === s.turn && !over, tag: i === s.turn && !over ? 'Turn' : '',
      pts: `${s.pieces[i].filter((step) => step === L.HOME).length} of 4 home`,
    })));
    place();
    P.forEach((p, i) => ctx.send(p.id, buzz.includes(i) ? { ...viewOf(i), buzz: 200 } : viewOf(i)));
  }

  // ---------- the turns ----------

  function turnStart(again) {
    need = 'roll';
    roll = null;
    moves = [];
    update(again ? `${cur().name} rolled a six and rolls again.` : `${cur().name}'s turn to roll the die.`);
  }

  // Leave the outcome up for a moment, then pass the turn on (or let a six roll again).
  function settle(text, buzz) {
    need = 'wait';
    update(text, buzz);
    later(1100, () => turnStart(L.endRoll(s, roll)));
  }

  function doMove(piece) {
    const who = cur();
    const res = L.move(s, piece, roll);
    captures[s.turn] += res.captured.length;
    const sent = [...new Set(res.captured.map((hit) => hit.player))];
    let text = `${who.name} rolled a ${roll} and ${res.from < 0 ? 'leaves the yard' : res.home ? 'brings a piece home' : 'moves'}.`;
    for (const i of sent) text += ` ${P[i].name} goes back to the yard.`;
    ctx.sound.play(sent.length ? 'out' : res.home ? 'join' : 'tick');
    if (!L.won(s, s.turn)) return settle(text, sent);
    over = true;
    need = 'wait';
    update(`${who.name} has all four pieces home and wins.`);
    later(3000, () => ctx.end(rankBy(P.map((p, i) => [p.id, L.progress(s, i)])), statsFor(P, (p, i) => ({
      'Pieces home': s.pieces[i].filter((step) => step === L.HOME).length, Squares: L.progress(s, i), Captures: captures[i],
    }))));
  }

  // ---------- input from the phones (untrusted). The die is rolled here, never on a phone. ----------

  ctx.onInput((id, msg) => {
    if (over || id !== cur().id || !msg || typeof msg !== 'object') return;
    if (msg.roll && need === 'roll') {
      roll = 1 + Math.floor(Math.random() * 6);
      ctx.sound.play('tick');
      if (L.forfeits(s, roll)) return settle(`${cur().name} rolled a third six in a row and loses the turn.`);
      moves = L.legalMoves(s, roll);
      if (!moves.length) return settle(`${cur().name} rolled a ${roll}. No piece can move.`);
      if (moves.length === 1) {
        need = 'wait';
        update(`${cur().name} rolled a ${roll}.`);
        return later(500, () => doMove(moves[0]));
      }
      need = 'move';
      update(`${cur().name} rolled a ${roll} and picks a piece to move.`);
    } else if (need === 'move' && Number.isInteger(msg.move) && moves.includes(msg.move)) {
      doMove(msg.move);
    }
  });

  turnStart(false);
  return {
    sync(id) { const i = P.findIndex((p) => p.id === id); if (i >= 0) ctx.send(id, viewOf(i)); },
    skip() { if (over) return; clearTimeout(timer); L.pass(s); turnStart(false); },
    stop() { clearTimeout(timer); },
  };
}
