// A small picture of each game, for the TV's shelf and the phones' list. Each one is drawn here, in the table's own
// colours (felt, card stock, ink, wood, the vermilion accent and the players' pieces), on a field 160 wide and 100 high.
// To add one: write a function under the game's id that returns SVG. A game without a picture shows its initial.
// The TV can show a picture in a frame wider than the field, with felt at the sides. A ground that is not plain
// felt (a floor, lanes) is therefore drawn from x = -100 to 260.
import { COLOURS } from '../kit/pieces.js';

const [BRICK, TEAL, OCHRE, PLUM, , SLATE] = COLOURS.map(([, hex]) => hex);
const FELT = '#1b4735', LIGHT = '#235c45', DARK = '#143427', PALE = '#8fbfa8';
const CREAM = '#f6efdd', SAND = '#d9cdaa', INK = '#1c1a16', WOOD = '#b89468', UMBER = '#8b6b52', EDGE = '#7d7050';
const HOT = '#f0745a', RED = '#a82d17'; // the accent: on felt, and on card stock
const RAD = Math.PI / 180;
const n = (v) => +v.toFixed(1);

const rect = (x, y, w, h, fill, rx = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
const disc = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const oval = (x, y, rx, ry, fill, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const shape = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, colour, w = 2, more = '') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const edge = (colour, w = 1) => `stroke="${colour}" stroke-width="${w}"`;
const word = (x, y, s, size, fill = INK) => `<text x="${x}" y="${y}" font-family="'Alfa Slab One', Georgia, serif" font-size="${size}" text-anchor="middle" dominant-baseline="central" fill="${fill}">${s}</text>`;
const at = (x, y, turn, k, inner) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${inner}</g>`;
const each = (list, fn) => list.map((item) => fn(...item)).join('');
const times = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('');
const cells = (cols, rows, fn) => times(cols * rows, (i) => fn(i % cols, Math.floor(i / cols)));
const board = (rows, fn) => rows.map((row, r) => [...row].map((ch, c) => fn(ch, c, r)).join('')).join(''); // a board written as rows of letters

// A player's piece, as on the table: a colour with a cream rim and a cream middle.
const piece = (x, y, r, fill) => disc(x, y, r, fill, edge(CREAM, n(r / 5))) + disc(x, y, n(r * .45), CREAM);

// Playing cards, 26 by 36 about their middle; k makes one bigger. The back is the one the card games use.
const SUITS = { h: 'M0 5C-8-1-4-7 0-3 4-7 8-1 0 5Z', d: 'M0-6 5 0 0 6-5 0Z', s: 'M0-6C8 1 4 6 0 2-4 6-8 1 0-6ZM0 1 2.5 6h-5Z' };
const ink = (suit) => (suit === 's' ? INK : RED);
const pip = (suit, x, y, k) => shape(SUITS[suit], ink(suit), `transform="translate(${x} ${y}) scale(${k})"`);
const card = (x, y, turn, k, face) => at(x, y, turn, k, rect(-13, -18, 26, 36, CREAM, 3, edge(EDGE, 1)) + face);
const back = (x, y, turn, k) => at(x, y, turn, k, rect(-13, -18, 26, 36, '#0e241c', 3, edge(CREAM, 1.5)) + rect(-9.5, -14.5, 19, 29, 'none', 1.5, edge(PALE, 1)));
const face = (rank, suit) => word(-6.5, -11, rank, 9, ink(suit)) + pip(suit, -6.5, -2.5, .7) + pip(suit, 2.5, 6, 1.3);

const tank = (x, y, turn, colour) => at(x, y, turn, 1, rect(-12, -10.5, 24, 21, INK, 2) + rect(-11, -7, 22, 14, colour, 1.5)
  + rect(0, -1.75, 17, 3.5, CREAM, 1) + disc(0, 0, 5, CREAM, edge(INK, .8)));
const car = (x, y, turn, colour) => at(x, y, turn, 1, rect(-6.5, -4, 13, 8, colour, 2.5, edge(CREAM, 1)) + rect(1, -2.5, 3, 5, CREAM, 1));
const TRACK = 'M40 26h66a24 24 0 0 1 0 48H92c-10 0-10-14-20-14s-10 14-20 14H40a24 24 0 0 1 0-48z';

const PICTURES = {
  // ---------- board ----------
  ludo: () => rect(38, 8, 84, 84, CREAM, 4)
    + each([[40, 10, BRICK], [90, 10, TEAL], [40, 60, OCHRE], [90, 60, SLATE]], (x, y, c) => rect(x, y, 30, 30, c, 3) + disc(x + 15, y + 15, 9, CREAM) + disc(x + 15, y + 15, 4, c))
    + rect(43, 47.5, 27, 5, BRICK) + rect(77.5, 13, 5, 27, TEAL) + rect(77.5, 60, 5, 27, OCHRE) + rect(90, 47.5, 27, 5, SLATE)
    + shape('M72 58V42l8 8z', BRICK) + shape('M72 42h16l-8 8z', TEAL) + shape('M88 58H72l8-8z', OCHRE) + shape('M88 42v16l-8-8z', SLATE),

  'snakes-ladders': () => cells(8, 5, (c, r) => rect(16 + c * 16, 10 + r * 16, 16, 16, (c + r) % 2 ? SAND : CREAM))
    + line('M38 84 58 24M50 84 70 24', UMBER, 3) + line('M41.3 74h12M44.7 64h12M48 54h12M51.3 44h12M54.7 34h12', UMBER, 2.5)
    + line('M122 22c-22 6 14 22-4 34s-22 8-26 24', BRICK, 7) + disc(122, 22, 6, BRICK) + disc(124, 20, 1.6, CREAM)
    + piece(26, 82, 5.5, SLATE),

  'tic-tac-toe': () => line('M66 10v80M94 10v80M40 36h80M40 64h80', WOOD, 3)
    + each([[52, 22], [80, 50], [108, 78]], (x, y) => line(`M${x - 8} ${y - 8}l16 16m0-16-16 16`, HOT, 5))
    + each([[80, 22], [108, 50], [52, 78]], (x, y) => disc(x, y, 8.5, 'none', edge(CREAM, 5))),

  'four-row': () => rect(30, 10, 100, 80, WOOD, 6)
    + board(['.......', '.......', '...c...', '..cbb..', '.bbcbc.', 'cbccbbc'], (ch, c, r) => disc(41 + c * 13, 20 + r * 12, 5, ch === 'c' ? CREAM : ch === 'b' ? BRICK : DARK)),

  reversi: () => rect(36, 6, 88, 88, WOOD, 4) + rect(38, 8, 84, 84, '#2e765a')
    + line(times(5, (i) => `M${52 + i * 14} 8v84M38 ${22 + i * 14}h84`), DARK, 1)
    + board(['......', '...c..', '..ckk.', '.ckc..', '..kkc.', '......'], (ch, c, r) => (ch === '.' ? '' : disc(45 + c * 14, 15 + r * 14, 5.2, ch === 'c' ? CREAM : INK))),

  'dots-boxes': () => rect(57.5, 39.5, 21, 21, BRICK, 2) + rect(81.5, 39.5, 21, 21, SLATE, 2)
    + line('M56 38h48v24H56zM80 38v24M32 14h24M104 62v24M32 62v24h24M128 14v24', CREAM, 3)
    + cells(5, 4, (c, r) => disc(32 + c * 24, 14 + r * 24, 4, CREAM)),

  checkers: () => rect(36, 6, 88, 88, INK, 4)
    + cells(6, 6, (c, r) => rect(38 + c * 14, 8 + r * 14, 14, 14, (c + r) % 2 ? UMBER : CREAM)
      + ((c + r) % 2 && r !== 2 && r !== 3 ? disc(45 + c * 14, 15 + r * 14, 5, r < 2 ? INK : BRICK, edge(CREAM, 1.2)) : ''))
    + disc(73, 57, 5, BRICK, edge(CREAM, 1.2)) + disc(73, 57, 2, CREAM), // one piece is out in the middle, and a king

  chess: () => cells(18, 5, (c, r) => ((c + r) % 2 ? rect(c * 20 - 100, r * 20, 20, 20, LIGHT) : ''))
    + shape('M31 86v-6h4l3-34h-5V32h5v5h4.5v-5h5v5H52v-5h5v14h-5l3 34h4v6z', INK, edge(CREAM, 1.5)) // a rook
    + shape('M64 88v-6h4l5-38h-3v-6h20v6h-3l5 38h4v6z', CREAM) + shape('M78 14h4v5h5v4h-5v15h-4V23h-5v-4h5z', CREAM) // the king
    + shape('M103 86v-6h5l4-20h8l4 20h5v6z', INK, edge(CREAM, 1.5)) + disc(116, 50, 9, INK, edge(CREAM, 1.5)), // a pawn

  'sea-battle': () => rect(16, 10, 128, 80, DARK, 3)
    + line(times(7, (i) => `M${32 + i * 16} 10v80`) + times(4, (i) => `M16 ${26 + i * 16}h128`), LIGHT, 1)
    + rect(33, 29, 62, 10, CREAM, 5) + rect(115, 43, 10, 46, CREAM, 5) + rect(33, 61, 30, 10, CREAM, 5)
    + each([[56, 34], [72, 34], [120, 66]], (x, y) => disc(x, y, 4, RED))
    + each([[104, 18], [24, 50], [88, 82], [72, 66], [136, 34]], (x, y) => disc(x, y, 3, 'none', edge(PALE, 1.5))),

  carrom: () => rect(34, 4, 92, 92, UMBER, 5) + rect(40, 10, 80, 80, WOOD, 2)
    + each([[45, 15], [115, 15], [45, 85], [115, 85]], (x, y) => disc(x, y, 4.5, INK))
    + line('M58 22h44M58 78h44M52 28v44M108 28v44', INK, 1) + disc(80, 50, 13, 'none', edge(INK, 1))
    + times(6, (i) => disc(n(80 + 8 * Math.cos(i * 60 * RAD)), n(50 + 8 * Math.sin(i * 60 * RAD)), 3.6, i % 2 ? INK : CREAM, edge(INK, .5)))
    + disc(80, 50, 3.6, RED) + disc(80, 78, 5.5, CREAM, edge(INK, 1)),

  'city-deeds': () => rect(14, 52, 20, 36, CREAM, 1) + shape('M36 88V36l11-10 11 10v52z', CREAM) + rect(60, 62, 18, 26, CREAM, 1)
    + cells(2, 3, (c, r) => rect(18.5 + c * 7.5, 57 + r * 10, 4, 5.5, FELT)) + cells(2, 4, (c, r) => rect(41 + c * 8, 41 + r * 11, 4.5, 6, FELT))
    + cells(2, 2, (c, r) => rect(63.5 + c * 7, 67 + r * 10, 4, 5.5, FELT)) + line('M8 88h144', CREAM, 2)
    + at(114, 50, 8, 1, rect(-23, -30, 46, 60, CREAM, 2, edge(INK, .8)) + rect(-23, -30, 46, 11, OCHRE, 2) // the deed, with its seal
      + line('M-15-9h30M-15-1h30M-15 7h18', INK, 1.6) + shape('M7 22 5 31l6-3 6 3-2-9z', RED) + disc(11, 18, 6.5, RED)),

  // ---------- cards ----------
  bluff: () => back(46, 60, -14, 1.5) + back(64, 57, -2, 1.5) + back(82, 60, 10, 1.5)
    + rect(92, 10, 60, 30, CREAM, 8) + shape('M104 38l-8 14 18-14z', CREAM) + word(122, 25.5, 'K K K', 15),

  'last-card': () => each([[48, 53, -10, TEAL, '5'], [112, 53, 10, SLATE, '+2'], [80, 50, 0, BRICK, '7']], (x, y, turn, c, s) =>
    card(x, y, turn, 1.7, rect(-10.5, -15.5, 21, 31, 'none', 2, edge(c, 2.5)) + word(0, .5, s, s.length > 1 ? 11 : 16, c))),

  rummy: () => each([[-24, '4', 'h'], [-12, '5', 'h'], [0, '6', 'h'], [12, '9', 's'], [24, '9', 'd']], (a, rank, suit) =>
    card(n(80 + 95 * Math.sin(a * RAD)), n(145 - 95 * Math.cos(a * RAD)), a, 1.5, face(rank, suit))),

  'teen-patti': () => card(38, 50, -8, 1.5, face('A', 's')) + card(62, 47, 0, 1.5, face('K', 'h')) + card(86, 50, 8, 1.5, face('Q', 'd'))
    + times(5, (i) => oval(130, 82 - i * 6, 15, 6, i % 2 ? CREAM : HOT, edge(INK, .8))),

  tambola: () => rect(10, 24, 102, 51, CREAM, 3) + line('M27 24v51M44 24v51M61 24v51M78 24v51M95 24v51M10 41h102M10 58h102', EDGE, .8)
    + each([[0, 0, '4'], [2, 0, '23'], [4, 0, '47'], [1, 1, '16'], [3, 1, '38'], [0, 2, '9'], [2, 2, '25'], [4, 2, '51']], (c, r, s) => word(18.5 + c * 17, 33 + r * 17, s, 9))
    + each([[2, 0], [1, 1], [4, 2]], (c, r) => disc(18.5 + c * 17, 32.5 + r * 17, 7.5, 'none', edge(RED, 2.2)))
    + disc(130, 50, 22, OCHRE, edge(CREAM, 2)) + disc(130, 50, 14, CREAM) + word(130, 50.5, '27', 15),

  memory: () => cells(4, 2, (c, r) => (c + r * 4 === 1 || c + r * 4 === 6
    ? card(32 + c * 32, 28 + r * 44, 0, 1.1, pip('h', 0, 0, 2)) : back(32 + c * 32, 28 + r * 44, 0, 1.1))),

  // ---------- action ----------
  'bumper-arena': () => disc(74, 54, 40, UMBER) + disc(74, 51, 40, WOOD) + disc(74, 51, 28, 'none', `${edge(CREAM, 1.2)} stroke-dasharray="3 4"`)
    + piece(58, 44, 9, BRICK) + piece(80, 66, 9, TEAL) + piece(96, 38, 9, PLUM)
    + line('M112 31l6-2M113 38l7-1', CREAM, 2) + piece(132, 26, 9, OCHRE),

  'tap-sprint': () => line('M-100 10h360M-100 30h360M-100 50h360M-100 70h360M-100 90h360', PALE, 1)
    + cells(2, 20, (c, r) => rect(130 + c * 4, 10 + r * 4, 4, 4, (c + r) % 2 ? CREAM : INK))
    + each([[104, 20, BRICK], [78, 40, TEAL], [116, 60, OCHRE], [56, 80, PLUM]], (x, y, c) =>
      line(`M${x - 24} ${y}h10M${x - 20} ${y - 4}h7M${x - 20} ${y + 4}h7`, CREAM, 1.5) + piece(x, y, 7.5, c)),

  'flap-race': () => each([[30, 26, 62], [78, 44, 80], [126, 20, 56]], (x, gap, end) =>
    rect(x, 0, 18, gap, WOOD) + rect(x, 0, 4, gap, UMBER) + rect(x, end, 18, 100 - end, WOOD) + rect(x, end, 4, 100 - end, UMBER))
    + line('M14 60q10-20 24-8', CREAM, 1.5, 'stroke-dasharray="1 5"')
    + each([[60, 46, BRICK], [108, 62, SLATE]], (x, y, c) => disc(x, y, 7.5, c, edge(CREAM, 1.5)) + oval(x - 2, y + 1.5, 4.5, 2.8, CREAM)
      + shape(`M${x + 6.5} ${y - 2.5}l6 2.5-6 2.5z`, OCHRE) + disc(x + 3, y - 3, 1.2, CREAM)),

  'snake-arena': () => rect(6, 6, 148, 88, 'none', 4, edge(PALE, 1.5))
    + line('M20 78h40V46h34', BRICK, 9) + disc(94, 46, 6.5, BRICK) + disc(96, 43.5, 1.4, CREAM) + disc(96, 48.5, 1.4, CREAM)
    + line('M142 22h-26v48H88', SLATE, 9) + disc(88, 70, 6.5, SLATE) + disc(86, 67.5, 1.4, CREAM) + disc(86, 72.5, 1.4, CREAM)
    + disc(38, 26, 4, HOT) + disc(132, 84, 4, HOT),

  'light-trails': () => rect(-100, 0, 360, 100, DARK) + line(times(17, (i) => `M${i * 20 - 80} 0v100`) + times(4, (i) => `M-100 ${20 + i * 20}h360`), FELT, 1)
    + each([['M10 80h50V50h40V22', HOT, 100, 22], ['M150 64h-30V30', PALE, 120, 30], ['M30 10v24h26', CREAM, 56, 34]], (d, c, x, y) =>
      line(d, c, 8, 'opacity=".25"') + line(d, c, 3) + rect(x - 3.5, y - 3.5, 7, 7, c, 1)),

  'air-hockey': () => rect(10, 14, 140, 72, CREAM, 10, edge(UMBER, 4))
    + line('M80 16v68', RED, 1.5) + disc(80, 50, 13, 'none', edge(RED, 1.5)) + rect(6, 36, 7, 28, INK, 2) + rect(147, 36, 7, 28, INK, 2)
    + each([[42, 58, BRICK], [120, 40, SLATE]], (x, y, c) => disc(x, y, 11, c, edge(INK, 1)) + disc(x, y, 5, 'none', edge(CREAM, 2)))
    + line('M66 60l12-6M68 66l10-5', INK, 1.5) + disc(90, 48, 5, INK),

  'tank-battle': () => rect(70, 6, 10, 36, WOOD, 1) + rect(70, 68, 10, 26, WOOD, 1) + rect(100, 48, 40, 10, WOOD, 1) + rect(18, 26, 30, 10, WOOD, 1)
    + line('M58 70 106 60 132 66', CREAM, 1.5, 'stroke-dasharray="1 5"') + disc(136, 67, 3, CREAM) // the shot bounces off the wall
    + tank(36, 70, 0, BRICK) + tank(124, 26, 180, SLATE),

  'bomb-maze': () => rect(17, 5, 126, 90, LIGHT, 3)
    + cells(7, 5, (c, r) => (c % 2 && r % 2 ? rect(18 + c * 18, 6 + r * 18, 16, 16, UMBER, 2) : ''))
    + each([[2, 0], [0, 2], [3, 2], [6, 3], [2, 4], [4, 4]], (c, r) => rect(18 + c * 18, 6 + r * 18, 16, 16, WOOD, 2) + line(`M${21 + c * 18} ${9 + r * 18}l10 10m0-10-10 10`, UMBER, 1.5))
    + shape('M116 34l4 12 12 4-12 4-4 12-4-12-12-4 12-4z', HOT) + disc(116, 50, 4, CREAM)
    + disc(62, 51, 6.5, INK, edge(CREAM, 1)) + line('M66 46q3-5 7-3', CREAM, 1.5) + disc(74, 42.5, 2.2, HOT)
    + piece(26, 14, 6.5, BRICK) + piece(134, 86, 6.5, TEAL),

  'chalk-circuit': () => at(7, 0, 0, 1, line(TRACK, CREAM, 15) + line(TRACK, FELT, 12) // two chalk lines: the road between them
    + cells(2, 4, (c, r) => rect(64 + c * 3, 20 + r * 3, 3, 3, (c + r) % 2 ? CREAM : INK))
    + car(84, 24, 0, BRICK) + car(100, 29, 0, TEAL) + car(130, 50, 90, OCHRE) + car(72, 60, 180, PLUM)),

  // ---------- party ----------
  quiz: () => rect(20, 10, 120, 24, CREAM, 4) + line('M30 18h84M30 26h52', INK, 2.5)
    + each([[20, 44, 'A', BRICK], [83, 44, 'B', TEAL], [20, 70, 'C', OCHRE], [83, 70, 'D', SLATE]], (x, y, s, c) =>
      rect(x, y, 57, 20, CREAM, 4) + disc(x + 11, y + 10, 7, c) + word(x + 11, y + 10.5, s, 9, CREAM)
      + (s === 'B' ? line(`M${x + 26} ${y + 10}l5 5 10-10`, FELT, 3.5) : line(`M${x + 24} ${y + 10}h24`, EDGE, 2.5))),

  'draw-guess': () => rect(12, 10, 94, 80, CREAM, 3)
    + line('M32 74V48l17-15 17 15v26zM44 74V60h10v14', INK, 3) + disc(86, 28, 7, 'none', edge(RED, 3)) + line('M86 14v3M98 28h-2M95 19l-2 2M95 37l-2-2', RED, 2.5)
    + rect(112, 12, 42, 26, CREAM, 6) + shape('M120 36l-6 12 16-12z', CREAM) + word(120, 21.5, 'H', 10) + line('M117 30h6M127 30h6M137 30h6M147 30h3', INK, 2)
    + at(106, 86, -42, 1, rect(0, -4, 34, 8, OCHRE) + shape('M0-4-9 0 0 4z', CREAM) + shape('M-9 0-5-1.8v3.6z', INK) + rect(34, -4, 7, 8, BRICK, 1)),
};

export const hasPicture = (id) => Object.hasOwn(PICTURES, id);

// The picture as SVG text. It is decoration: the game's name always stands beside it.
export function picture(game) {
  const draw = PICTURES[hasPicture(game.id) ? game.id : ''] ?? (() => word(80, 52, [...game.name][0], 56, CREAM));
  return `<svg viewBox="0 0 160 100" aria-hidden="true" focusable="false">${draw()}</svg>`; // the felt under it is the .thumb's own ground
}

export function thumb(game) {
  const el = document.createElement('span');
  el.className = 'thumb';
  el.innerHTML = picture(game); // drawn above from the game list: never a player's text
  return el;
}
