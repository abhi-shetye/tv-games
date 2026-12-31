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
const SUITS = { h: 'M0 5C-8-1-4-7 0-3 4-7 8-1 0 5Z', d: 'M0-6 5 0 0 6-5 0Z', s: 'M0-6C8 1 4 6 0 2-4 6-8 1 0-6ZM0 1 2.5 6h-5Z',
  c: 'M0-6.2a3 3 0 1 0 .01 0ZM-3.3-2a3 3 0 1 0 .01 0ZM3.3-2a3 3 0 1 0 .01 0ZM0 0 2.5 6h-5Z' };
const ink = (suit) => (suit === 's' || suit === 'c' ? INK : RED);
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

  // ---------- the fifteen games of version 6 ----------
  mancala: () => rect(5, 18, 150, 64, WOOD, 16) + rect(11, 26, 17, 48, UMBER, 8.5) + rect(132, 26, 17, 48, UMBER, 8.5)
    + board(['445555', '440550'], (ch, c, r) => disc(40 + c * 16, 37 + r * 26, 7, UMBER) // two pits sown, two seeds in the store
      + times(+ch, (i) => disc(n(40 + c * 16 + 3.7 * Math.cos((i * 360 / ch + 45) * RAD)), n(37 + r * 26 + 3.7 * Math.sin((i * 360 / ch + 45) * RAD)), 1.9, CREAM)))
    + disc(138, 68, 1.9, CREAM) + disc(143, 68, 1.9, CREAM),

  mills: () => rect(36, 6, 88, 88, CREAM, 3)
    + line('M44 14h72v72H44zM56 26h48v48H56zM68 38h24v24H68zM80 14v24M80 62v24M44 50h24M92 50h24', INK, 1.5)
    + cells(7, 7, (c, r) => ((c !== 3 || r !== 3) && (c === 3 || r === 3 || Math.abs(c - 3) === Math.abs(r - 3)) ? disc(44 + c * 12, 14 + r * 12, 1.8, INK) : ''))
    + line('M44 14h72', RED, 4) // a mill along the top
    + each([[44, 14, BRICK], [80, 14, BRICK], [116, 14, BRICK], [56, 74, BRICK], [92, 50, BRICK], [56, 26, SLATE], [104, 50, SLATE], [80, 74, SLATE], [68, 62, SLATE]], (x, y, c) => piece(x, y, 5.5, c)),

  // Pig, Liar's Dice and Five Dice share one die, so the three are drawn together.
  ...(() => {
    const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]; // the nine places, as in kit/die.js
    const die = (x, y, turn, k, face, pips = INK) => at(x, y, turn, k, rect(-10, -10, 20, 20, CREAM, 4, edge(EDGE, 1))
      + each(PIPS[face].map((i) => [(i % 3 - 1) * 5.5, (Math.floor(i / 3) - 1) * 5.5]), (px, py) => disc(px, py, 2.1, pips)));
    return {
      // A china pig for the bank, and the one that loses the turn on its way to the slot.
      pig: () => line('M31 52c-9-1-9-11-2-10', CREAM, 3) + rect(46, 78, 10, 14, CREAM, 3) + rect(84, 78, 10, 14, CREAM, 3)
        + oval(70, 58, 40, 27, CREAM) + shape('M84 39C85 29 91 25 100 26 97 31 98 37 101 42z', SAND, edge(EDGE, 1)) + rect(104, 48, 14, 17, SAND, 6, edge(EDGE, 1))
        + disc(111, 53.5, 1.5, INK) + disc(111, 59.5, 1.5, INK) + disc(96, 49, 2.3, INK) + rect(58, 33.5, 22, 4, INK, 2)
        + line('M119 26Q96 4 70 29', CREAM, 1.5, 'stroke-dasharray="1 5"') + die(134, 26, 14, 1.25, 1, RED),

      // The cup comes up off the dice, and the bubble holds the bid: four fives.
      'liars-dice': () => die(86, 87, -8, .85, 5) + die(106, 85, 10, .85, 2) + die(127, 88, -4, .85, 5)
        + at(58, 50, -16, 1, shape('M-24 30-17-30h34l7 60z', WOOD) + rect(-28, 27, 56, 8, UMBER, 3) + line('M-15-21h30M-20 17h40', UMBER, 2.5))
        + rect(98, 8, 54, 30, CREAM, 8) + shape('M110 36l-8 13 18-13z', CREAM)
        + word(112, 23.5, '4', 17) + line('M122.5 20.5l5 5m0-5-5 5', INK, 1.6) + die(140, 23, 0, .9, 5),

      // The score sheet with one box ringed, and the five dice that fill it: a full house.
      'five-dice': () => at(34, 50, -5, 1, rect(-24, -40, 48, 80, CREAM, 3, edge(EDGE, 1))
          + line(times(7, (i) => `M-24 ${i * 10 - 28}h48`) + 'M4-40v80', EDGE, .8)
          + line(each([[-23, 14], [-13, 17], [-3, 12], [7, 16], [17, 14], [27, 18], [36, 11]], (y, w) => `M-19 ${y}h${w}`), INK, 2)
          + word(14, -22.5, '6', 7) + word(14, -2.5, '12', 7) + word(14, 17.5, '19', 7) + disc(14, 17, 6.5, 'none', edge(RED, 1.8)))
        + die(84, 28, -10, 1.15, 5) + die(112, 22, 8, 1.15, 5) + die(140, 32, -4, 1.15, 5) + die(97, 64, 12, 1.15, 2) + die(127, 68, -8, 1.15, 2),
    };
  })(),

  // The runs on the table: each suit grows from its 7, and an outline waits for the next card. The ring is the card played last.
  sevens: () => board(['.678.', '56789', '..78.'], (ch, c, r) => (ch === '.'
    ? at(34 + c * 23, 19 + r * 31, 0, .8, rect(-13, -18, 26, 36, 'none', 3, `${edge(PALE, 1.2)} stroke-dasharray="3 3"`))
    : card(34 + c * 23, 19 + r * 31, 0, .8, word(0, -5, ch, 16, ink('shd'[r])) + pip('shd'[r], 0, 9.5, 1.1)))) // small cards: the number is large
    + rect(113, 33, 26, 34, 'none', 4, edge(HOT, 2)),

  // A 21 with two cards, against the dealer's hand with one card face down.
  'twenty-one': () => back(112, 24, -6, .9) + card(134, 25, 6, .9, face('9', 'd'))
    + card(42, 54, -8, 1.6, face('A', 's')) + card(70, 52, 6, 1.6, face('K', 'h')) + word(123, 70, '21', 34, CREAM),

  // The three chits, drawn as the game draws them: a rock, a sheet of paper and a pair of scissors.
  'rock-paper-scissors': () => each([
    [30, -7, shape('M-15 7C-17-2-12-10-4-13c7-3 15 0 18 6 3 5 3 12-2 15-4 3-11 2-17 2-5 0-9-1-10-3z', SAND, edge(INK, 2)) + line('M-6-4l6-4M3 5l6-2', INK, 2)],
    [80, 0, line('M-11-16h13l9 9v23h-22zM2-16v9h9M-6 2h12M-6 9h12', INK, 2)],
    [130, 7, disc(-8, 11, 5, 'none', edge(INK, 2)) + disc(8, 11, 5, 'none', edge(INK, 2)) + line('M-5.5 6.5 8-16M5.5 6.5-8-16', INK, 2.5)],
  ], (x, turn, art) => at(x, 50, turn, 1, rect(-22, -22, 44, 44, CREAM, 6, edge(EDGE, 1)) + art)),

  'four-walls': () => rect(45, 12, 70, 70, CREAM, 1, edge(INK, 1)) + rect(42, 7, 76, 5, INK, 1) // nobody guards the top wall: it is solid
    + line('M56 42 79 16 97 43', EDGE, 1.5, 'stroke-dasharray="1 5"') + disc(97, 43, 4, INK, edge(RED, 1.5)) // the ball, off a paddle and the wall
    + each([[49, 32, 4, 20, BRICK], [107, 44, 4, 20, TEAL], [64, 74, 20, 4, OCHRE]], (x, y, w, h, c) => rect(x, y, w, h, c, 1.5, edge(INK, .6)))
    + piece(35, 42, 6.5, BRICK) + piece(125, 54, 6.5, TEAL) + piece(74, 89.5, 6, OCHRE)
    + each([[35, 53], [35, 58], [35, 63], [125, 65], [125, 70], [84.5, 89.5], [89.5, 89.5], [94.5, 89.5]], (x, y) => disc(x, y, 1.6, CREAM)), // lives

  'rock-fall': () => rect(8, 8, 144, 84, CREAM, 2)
    + each([[20, 12], [88, 18], [120, 10]], (x, wide) => rect(x - wide / 2, 8, wide, 3, SAND)) // marks on the top edge: more rocks are coming
    + each([[36, 36, 1.1, 20], [72, 24, .8, 70], [104, 48, 1.5, 130], [138, 28, .9, 200]], (x, y, k, turn) =>
      line(`M${x} ${n(y - 13 * k)}v${n(-6 * k)}`, EDGE, 1.2, 'stroke-dasharray="1 4"') + at(x, y, turn, k, shape('M-10-2-6-9 3-10 9-5 10 4 4 10-5 9-10 4z', INK)))
    + piece(54, 78, 7, TEAL) + line('M107 73h8M109 79h6', EDGE, 1.5) + piece(126, 76, 7, PLUM), // one has just got out from under the big rock

  'tug-of-war': () => line('M80 6v88', PALE, 1.2, 'stroke-dasharray="4 4"') + line('M56 12v76M104 12v76', PALE, 1.2) // chalk: the centre and the two win lines
    + line('M-100 50h360', INK, 5.5) + line('M-100 50h360', WOOD, 3.5) + shape('M-100 50h360', 'none', `${edge(UMBER, 3.5)} stroke-dasharray="1 5"`)
    + shape('M68 46h8v20l-4-4-4 4z', HOT, edge(INK, .8)) // the flag: the left team is ahead
    + piece(40, 40, 8.5, BRICK) + piece(24, 60, 8.5, OCHRE) + piece(106, 40, 8.5, TEAL) + piece(122, 60, 8.5, PLUM),

  // The patch: a mole is out of the middle hole. The hedgehog, with the ring round its hole, is the one not to tap.
  'mole-patch': () => rect(28, 6, 104, 88, CREAM, 3)
    + cells(3, 3, (c, r) => oval(48 + c * 32, 28 + r * 27, 12, 4.5, INK))
    + shape('M71 55V42a9 9 0 0 1 18 0v13a9 3.2 0 0 1-18 0z', UMBER) + oval(69.5, 55, 2.6, 1.6, WOOD) + oval(90.5, 55, 2.6, 1.6, WOOD)
    + oval(80, 45.5, 4.8, 3.6, WOOD) + oval(80, 43.2, 2, 1.4, INK) + disc(76.2, 39.6, 1.1, INK) + disc(83.8, 39.6, 1.1, INK)
    + oval(112, 82, 15, 6.5, 'none', edge(RED, 1.8))
    + shape(times(7, (i) => `M${[-.22, 0, .22].map((da, k) => { const a = (180 + i * 30) * RAD + da, far = k === 1 ? 10.8 : 7.5; return `${n(112 + far * Math.cos(a))} ${n(71.5 + far * Math.sin(a))}`; }).join('L')}z`), INK)
    + shape('M104.5 82V71.5a7.5 7.5 0 0 1 15 0V82a7.5 2.8 0 0 1-15 0z', INK)
    + oval(112, 75, 4.6, 3.6, WOOD) + disc(110, 73.8, .9, INK) + disc(114, 73.8, .9, INK) + disc(112, 76.6, 1.2, RED),

  // The signal is up: the big button, and a slip with the time of the fastest tap.
  reflex: () => oval(58, 80, 46, 12, DARK) + oval(58, 76, 46, 12, CREAM)
    + shape('M28 52v18a30 9 0 0 0 60 0V52z', RED) + oval(58, 52, 30, 9, HOT)
    + line('M58 34V20M36 38l-8-11M80 38l8-11', CREAM, 3)
    + at(126, 50, 7, 1, rect(-24, -14, 48, 28, CREAM, 3, edge(EDGE, 1)) + word(0, .5, '231', 15)),

  // Four letter tiles in a muddle, and the row they belong in. The first letter is there already: the hint.
  'word-scramble': () => each([[35, 30, -10, 'R'], [65, 25, 7, 'D'], [95, 31, -4, 'W'], [125, 26, 11, 'O'], [35, 72, 0, 'W']], (x, y, turn, s) =>
    at(x, y, turn, 1, rect(-12.5, -12.5, 25, 25, CREAM, 3, edge(EDGE, 1)) + word(0, 1, s, 16)))
    + times(3, (i) => rect(52.5 + i * 30, 59.5, 25, 25, 'none', 3, `${edge(PALE, 1.5)} stroke-dasharray="4 3"`)),

  // The four chits: the Raja's is open and shows a crown, two are still folded, and the ring is on the Chor in his mask.
  'raja-mantri': () => each([
    [30, 46, -8, 20, shape('M-10 6V-7l5 6 5-9 5 9 5-6V6z', INK) + line('M-9 12h18', INK, 2)],
    [68, 68, 8, 10, rect(-16, -10, 32, 9, SAND, 2, edge(EDGE, 1))],
    [86, 30, -10, 10, rect(-16, -10, 32, 9, SAND, 2, edge(EDGE, 1))],
    [128, 52, 6, 20, rect(-11, -6, 22, 11, INK, 5.5) + disc(-5, -.5, 2.3, CREAM) + disc(5, -.5, 2.3, CREAM)],
  ], (x, y, turn, half, art) => at(x, y, turn, 1, rect(-16, -half, 32, half * 2, CREAM, 2, edge(EDGE, 1)) + art))
    + disc(128, 52, 27, 'none', edge(HOT, 2.5)),

  // ---------- the games of version 9: each builder adds its pictures under its own line ----------
  // -- batch A: kick-about, big-ball, try-line --
  // A try zone at each end. The carrier has taken a pass and is a step from the line, with a defender behind.
  'try-line': () => rect(-100, -2, 122, 104, LIGHT) + rect(138, -2, 122, 104, LIGHT) + line('M22 4v92', CREAM, 2.5) + line('M138 4v92', HOT, 2.5, 'stroke-dasharray="5 4"')
    + line('M58 72 96 50', CREAM, 1.5, 'stroke-dasharray="1 5"') + piece(48, 76, 9.5, OCHRE) + piece(78, 28, 9.5, TEAL)
    + piece(106, 46, 9.5, BRICK) + oval(119, 41, 6.5, 4.2, HOT, `${edge(INK, 1)} transform="rotate(-25 119 41)"`),
  // The huge ball between the two end lines: two push it one way and one pushes back.
  'big-ball': () => line('M20 6v88', CREAM, 2.5) + line('M140 6v88', HOT, 2.5, 'stroke-dasharray="5 4"')
    + disc(86, 50, 27, HOT, edge(INK, 1.5)) + disc(86, 50, 18, 'none', edge(INK, 1.2))
    + line('M29 36h9M27 62h9', CREAM, 2) + piece(52, 36, 9, BRICK) + piece(50, 62, 9, OCHRE) + piece(122, 50, 9, TEAL),
  // The pitch in chalk with a goal at each end, and the ball on its way from a kick into the right one.
  'kick-about': () => rect(10, 8, 140, 84, 'none', 0, edge(PALE, 1.2)) + line('M80 8v84', PALE, 1.2) + disc(80, 50, 14, 'none', edge(PALE, 1.2))
    + line('M10 34H3v32h7M150 34h7v32h-7', CREAM, 2.5)
    + line('M66 60 122 46', CREAM, 1.5, 'stroke-dasharray="1 5"') + disc(127, 45, 5, HOT, edge(INK, 1))
    + piece(52, 63, 9.5, BRICK) + piece(132, 62, 9.5, TEAL),
  // -- batch B: flag-dash, chor-police, brick-relay --
  // The two bases and the halfway line. The cream flag stands at home; the red one is on its way across, with a chaser behind.
  'flag-dash': () => line('M80 6v88', PALE, 1.2, 'stroke-dasharray="4 4"')
    + disc(22, 50, 17, 'none', edge(CREAM, 2)) + disc(138, 50, 17, 'none', `${edge(HOT, 2)} stroke-dasharray="5 3"`)
    + rect(54, 8, 8, 24, WOOD, 1) + rect(54, 68, 8, 24, WOOD, 1)
    + line('M22 60V38', WOOD, 2) + shape('M22 38l17 5.5L22 49z', CREAM, edge(INK, .8))
    + line('M108 44h8M109 50h6', CREAM, 1.5) + piece(94, 47, 9, TEAL) + piece(116, 70, 9, BRICK)
    + line('M100 40V19', WOOD, 2) + shape('M100 19h17l-5 5.5 5 5.5h-17z', HOT, edge(INK, .8)),

  // A robber runs for the hideout on the left with a bag from the bank; the police, in a cap, is behind. One robber is in the jail.
  'chor-police': () => rect(-100, 0, 122, 100, LIGHT) + line('M22 0v100', CREAM, 1.5)
    + rect(62, 8, 30, 30, SAND, 2, edge(INK, 1.5)) + piece(77, 23, 7, PLUM) + line('M69.5 8v30M77 8v30M84.5 8v30', INK, 2)
    + rect(120, 28, 30, 46, CREAM, 2, edge(INK, 1.5)) + shape('M124 45l11-9 11 9z', INK) + line('M128 50v11M135 50v11M142 50v11', INK, 2.5) + disc(135, 67.5, 3.5, RED, edge(INK, .8))
    + line('M65 72h8M66 78h6', CREAM, 1.5) + piece(50, 72, 9, TEAL) + rect(58.5, 55, 4, 4, HOT, .5, edge(INK, .8)) + disc(60.5, 63, 5, HOT, edge(INK, 1))
    + piece(98, 78, 9, SLATE) + shape('M91.5 72l2-6h9l2 6z', INK) + line('M89 72h18', INK, 2.5),

  // The pile on its pallet in the middle and a tower at each end, the left one further on. A runner brings a brick; one lies on the floor.
  'brick-relay': () => each([[8, 7], [118, 4]], (x, laid) => rect(x, 22, 34, 56, CREAM, 2, edge(INK, 1.5))
    + times(laid, (i) => rect(x + 3.5 + (i % 3) * 9.5, 65 - Math.floor(i / 3) * 12, 8, 10, RED, 1, edge(INK, .8))))
    + rect(64, 36, 32, 28, WOOD, 2, edge(INK, 1.5)) + each([[68, 41], [82, 41], [75, 52]], (x, y) => rect(x, y, 10, 7, RED, 1, edge(INK, .8)))
    + line('M63 77h7M64 83h5', CREAM, 1.5) + piece(52, 77, 8, TEAL) + rect(52, 63.5, 10, 6.5, HOT, 1, edge(INK, .8))
    + rect(98, 80, 10, 6.5, HOT, 1, edge(INK, .8)) + piece(105, 28, 8, PLUM),
  // -- batch C: dodge-ball, holi, seven-stones --
  // The middle line, a player on each side, one ball in the air and one at rest on the line.
  'dodge-ball': () => line('M80 6v88', CREAM, 2.5) + piece(34, 62, 13, TEAL) + piece(132, 32, 13, PLUM)
    + line('M57 55 92 44.5', PALE, 3, 'stroke-dasharray="1 7"') + disc(104, 40.5, 7.5, HOT, edge(INK, 1.5)) + disc(80, 82, 6.5, HOT, edge(INK, 1.5)),

  // Tiles painted by the two teams (the red ones carry an ink mark, as on the TV), a player and a balloon in the air.
  holi: () => board(['c..rr.', 'cc.rrr', 'ccc.rr', '.cc...'], (ch, c, r) => rect(15 + c * 22, 7 + r * 22, 20, 20, ch === 'c' ? CREAM : ch === 'r' ? HOT : LIGHT, 2)
      + (ch === 'r' ? rect(22 + c * 22, 14 + r * 22, 6, 6, INK, 1) : ''))
    + piece(47, 61, 9, TEAL) + shape('M78 43l-3.5 5h7z', CREAM, edge(INK, 1.2)) + disc(78, 37, 7, CREAM, edge(INK, 1.5)),

  // The pile of seven stones in its ring, and the ball on its way.
  'seven-stones': () => oval(66, 88, 46, 8, DARK, `${edge(PALE, 2)} stroke-dasharray="7 5"`)
    + times(7, (i) => rect(n(66 - (50 - i * 5) / 2), 79 - i * 10, 50 - i * 5, 9, i % 2 ? SAND : WOOD, 4, edge(INK, 1.2)))
    + line('M150 22 138 28', PALE, 3, 'stroke-dasharray="1 7"') + disc(126, 34, 8, HOT, edge(INK, 1.5)),
  // -- batch D: kabaddi, kho-kho, hold-the-hill, guard-the-king --
  // A king with a crown at each end of the walled floor, and the guards between them: one is nearly through to the right-hand king.
  'guard-the-king': () => rect(6, 6, 148, 88, 'none', 3, edge(INK, 6)) + rect(6, 6, 148, 88, 'none', 3, edge(WOOD, 3.5))
    + each([[28, OCHRE], [132, PLUM]], (x, c) => piece(x, 54, 10, c) + at(x, 34, 0, 1, shape('M-10 6V-7l5 6 5-9 5 9 5-6V6z', HOT, edge(INK, 1.2))))
    + piece(60, 34, 8.5, TEAL) + piece(84, 70, 8.5, SLATE)
    + line('M88 44 99 47', CREAM, 1.5, 'stroke-dasharray="1 4"') + piece(108, 50, 8.5, BRICK),
  // The three hills inside the wall: the Cream team holds one (a whole rim), the Red team one (a broken rim), and two players meet in the third.
  'hold-the-hill': () => rect(6, 6, 148, 88, 'none', 3, edge(INK, 6)) + rect(6, 6, 148, 88, 'none', 3, edge(WOOD, 3.5))
    + disc(80, 32, 19, SAND, `${edge(INK, 1.5)} stroke-dasharray="1 5" fill-opacity=".55"`)
    + disc(38, 66, 19, CREAM, edge(INK, 2)) + disc(122, 66, 19, HOT, `${edge(INK, 2)} stroke-dasharray="7 4"`)
    + piece(38, 66, 9, TEAL) + piece(124, 63, 9, PLUM) + piece(70, 31, 8.5, OCHRE) + piece(91, 35, 8.5, SLATE),
  // The row of seats across the court: the chaser, with the pointer, is about to give the Kho to the ringed team-mate; a runner is on the far side.
  'kho-kho': () => rect(12, 10, 136, 80, CREAM, 2, edge(INK, 1.5)) + rect(26, 48, 108, 4, SAND)
    + each([[46, OCHRE], [80, PLUM], [114, OCHRE]], (x, c) => rect(x - 10, 40, 20, 20, SAND, 2) + piece(x, 50, 7.5, c))
    + disc(80, 50, 11.5, 'none', edge(RED, 2.5))
    + piece(88, 27, 8, BRICK) + shape('M83.5 10.5h9l-4.5 6.5z', RED, edge(INK, 1))
    + piece(70, 76, 8, TEAL),
  // The court and its middle line: the raider is over it, a defender's arm is out, and the breath bar is running down.
  kabaddi: () => rect(30, 6, 100, 7, SAND, 1, edge(INK, 1)) + rect(30, 6, 58, 7, RED, 1, edge(INK, 1))
    + rect(12, 22, 136, 70, CREAM, 2, edge(INK, 1.5)) + line('M80 22v70', INK, 2)
    + line('M124 44 106 54', INK, 4) + piece(126, 43, 9, TEAL) + piece(122, 76, 9, SLATE) // the defenders
    + piece(100, 57, 9, BRICK) + shape('M95 41h10l-5 7z', RED, edge(INK, 1)) // the raider, with the pointer over the head
    + piece(38, 44, 9, OCHRE),
  // -- batch E: boat-race, three-legged-race, bucket-line, dahi-handi --
  // Two snake boats on their way to the line, and the drum between them with the ring that closes on the beat.
  'boat-race': () => line('M10 8q4-4 8 0t8 0M100 93q4-4 8 0t8 0M112 54q4-4 8 0t8 0', PALE, 1.5)
    + cells(2, 20, (c, r) => rect(140 + c * 4, 10 + r * 4, 4, 4, (c + r) % 2 ? CREAM : INK))
    + each([[40, 26, [BRICK, OCHRE, SLATE]], [12, 74, [TEAL, PLUM, BRICK]]], (x, y, crew) => line(`M${x + 16} ${y - 9}v-7M${x + 33} ${y + 9}v7M${x + 50} ${y - 9}v-7`, WOOD, 2.5)
      + shape(`M${x} ${y - 5}l4-4h52q16 0 22 9-6 9-22 9h-52l-4-4z`, WOOD, edge(INK, 1.2))
      + crew.map((colour, i) => piece(x + 16 + i * 17, y, 6.5, colour)).join(''))
    + disc(80, 50, 13, 'none', edge(HOT, 2.5)) + disc(80, 50, 8.5, WOOD, edge(INK, 1.2)) + disc(80, 50, 5.5, CREAM),

  // Two pairs on the track, each tied at the leg. The mark stands in front of the leg that steps next.
  'three-legged-race': () => line('M-100 6h360M-100 50h360M-100 94h360', PALE, 1)
    + cells(2, 22, (c, r) => rect(140 + c * 4, 6 + r * 4, 4, 4, (c + r) % 2 ? CREAM : INK))
    + each([[96, 28, BRICK, TEAL, -1], [58, 72, OCHRE, PLUM, 1]], (x, y, a, b, way) => piece(x - 3 * way, y - 9.5, 9, a) + piece(x + 3 * way, y + 9.5, 9, b)
      + oval(x, y, 5, 3, CREAM, edge(INK, 1.2)) + shape(`M${x + 10} ${y - way * 9.5 - 4}l6 4-6 4z`, HOT, edge(INK, 1))),

  // One line from the well to the tank: the bucket is over the second player, who reaches up, and the tank is half full.
  'bucket-line': () => line('M18 44H130', PALE, 1.5) + disc(18, 64, 11, WOOD, edge(INK, 1.2)) + disc(18, 64, 7, INK)
    + rect(130, 28, 24, 50, WOOD, 2, edge(INK, 1.2)) + rect(133, 31, 18, 44, INK) + rect(133, 53, 18, 22, CREAM)
    + each([[44, BRICK], [68, TEAL], [92, OCHRE], [116, PLUM]], (x, colour) => line(`M${x} 41v6`, PALE, 1.5) + piece(x, x === 68 ? 61 : 64, 9, colour))
    + line('M62 30a6 6 0 0 1 12 0', INK, 1.5) + shape('M60.5 30h15l-2.5 12h-10z', HOT, edge(INK, 1.2)),

  // A pyramid of six under the pot that hangs from the rope. The one at the top leans.
  'dahi-handi': () => line('M-100 4h360M80 4v7', PALE, 1.5)
    + rect(74, 10.5, 12, 5, HOT, 1, edge(INK, 1.2)) + disc(80, 24.5, 10, HOT, edge(INK, 1.2))
    + each([[60, 87, BRICK], [80, 87, TEAL], [100, 87, OCHRE], [70, 69, PLUM], [90, 69, SLATE], [85, 51, BRICK]], (x, y, colour) => piece(x, y, 9, colour)),
  // -- batch F: crew-ships, castle-siege, tied-together --
  // Two ships side to side: the Cream ship, with one sail, has fired a broadside of three balls at the Red ship. A rock lies near.
  'crew-ships': () => line('M12 40q4-4 8 0t8 0M22 88q4-4 8 0t8 0M112 90q4-4 8 0t8 0', PALE, 1.5)
    + shape('M124 50l10-2 8 7-1 10-10 4-9-7z', SAND, edge(INK, 1.2))
    + each([[64, 74, -8, CREAM, [[-4, 24]], ''], [72, 24, 172, HOT, [[-12, 20], [4, 20]], 'stroke-dasharray="3 2"']], (x, y, turn, sail, masts, dash) =>
      at(x, y, turn, 1, shape('M26 0Q12-12-18-9l-6 4v10l6 4Q12 12 26 0z', WOOD, edge(INK, 1.5)) + each(masts, (mx, tall) => rect(mx, -tall / 2, 7, tall, sail, 2, `${edge(INK, 1.2)} ${dash}`))))
    + each([[45, 51], [59, 49], [73, 47]], (x, y) => disc(x, y, 3.2, HOT, edge(INK, 1))),
  // Two castles from the side, each with its flag behind its wall. A stone from the Cream side is on its way to the Red wall, which has lost bricks.
  'castle-siege': () => rect(-100, 86, 360, 14, WOOD, 0, edge(INK, 1))
    + cells(3, 6, (c, r) => rect(22 + c * 7, 44 + r * 7, 7, 7, SAND, 0, edge(INK, .8)) + (r >= [3, 2, 0][c] ? rect(117 + c * 7, 44 + r * 7, 7, 7, SAND, 0, edge(INK, .8)) : ''))
    + line('M12 86V58M148 86V58', INK, 2) + shape('M12 58l11 5-11 5z', CREAM, edge(INK, 1)) + shape('M148 58l-11 5 11 5z', HOT, `${edge(INK, 1)} stroke-dasharray="3 2"`)
    + each([[58, 1, TEAL], [102, -1, BRICK]], (x, way, c) => line(`M${x + way * 7} 69l${way * 12}-14`, INK, 4.5) + line(`M${x + way * 7} 69l${way * 12}-14`, CREAM, 2) + piece(x, 77, 8, c))
    + line('M79 53Q92 16 108 32', PALE, 1.2, 'stroke-dasharray="1 4"') + disc(109, 33, 4, HOT, edge(INK, 1)),
  // The island with two pairs on it, each tied by a rope. The long rope moves to the right and sweeps a disc of the other pair along.
  'tied-together': () => disc(80, 53, 43, DARK) + disc(80, 50, 42, CREAM, edge(RED, 3))
    + line('M56 38h9M53 50h11M56 62h9', EDGE, 2)
    + each([['M78 24 84 76'], ['M92 47 110 68']], (d) => line(d, INK, 5) + line(d, WOOD, 2.6))
    + piece(78, 24, 9, BRICK) + piece(84, 76, 9, OCHRE) + piece(92, 47, 9, TEAL) + piece(110, 68, 9, PLUM),
  // -- batch G: rising-tide, head-volley --
  'rising-tide': () => rect(8, 8, 144, 84, CREAM, 2)
    + each([[20, 30, 40], [96, 24, 44], [56, 46, 46], [104, 64, 36]], (x, y, wide) => rect(x, y, wide, 5, WOOD, 1, edge(INK, 1))) // ledges on their way down
    + line('M84 36q10-20 24-20', EDGE, 1.2, 'stroke-dasharray="1 4"') + piece(112, 16.5, 7, PLUM) + piece(70, 38.5, 7, TEAL) // one has jumped up a row
    + shape('M8 80q9-7 18 0t18 0 18 0 18 0 18 0 18 0 18 0 18 0v12H8z', INK) + line('M8 80q9-7 18 0t18 0 18 0 18 0 18 0 18 0 18 0 18 0', RED, 2), // the sea
  'head-volley': () => rect(8, 8, 144, 84, CREAM, 2) + rect(8, 82, 144, 10, WOOD) + line('M8 82h144', INK, 1.5) // the floor
    + rect(78, 48, 4, 34, INK, 2) // the net
    + line('M52 54q26-44 50-12', EDGE, 1.2, 'stroke-dasharray="1 4"') + disc(104, 40, 6, RED, edge(INK, 1)) // the ball has gone over
    + piece(44, 62, 10, TEAL) + piece(116, 72, 10, SLATE), // one head jumped for it, the other waits under it
  // -- batch H: skip-rope, statues, gully-cricket, keep-it-up --
  // One long rope between two posts and a row of three: the middle one is in the air as the rope sweeps under.
  'skip-rope': () => rect(22, 36, 5, 50, WOOD, 1.5, edge(INK, 1)) + rect(133, 36, 5, 50, WOOD, 1.5, edge(INK, 1))
    + line('M24.5 40C24.5 100 135.5 100 135.5 40', HOT, 3.5) + rect(12, 86, 136, 4, WOOD, 1, edge(INK, 1))
    + piece(52, 75, 10.5, BRICK) + piece(80, 54, 10.5, TEAL) + piece(108, 75, 10.5, OCHRE),
  // The watcher's face at the far end, the home line under it, and three runners in their lanes.
  statues: () => line('M53 36v60M107 36v60', PALE, 1) + line('M-100 35h360', CREAM, 3, 'stroke-dasharray="4 8"')
    + disc(80, 17, 14, CREAM, edge(INK, 2)) + disc(74.5, 15, 2.8, INK) + disc(85.5, 15, 2.8, INK) + rect(75, 22, 10, 2.4, INK, 1)
    + piece(28, 80, 10.5, SLATE) + piece(80, 54, 10.5, BRICK) + piece(132, 68, 10.5, PLUM),
  // The stumps, the bat, and the ball coming in off the pitch.
  'gully-cricket': () => rect(-100, 80, 360, 7, SAND)
    + each([[26], [34], [42]], (x) => rect(x, 42, 4, 38, CREAM, 1, edge(INK, 1))) + rect(24, 38, 24, 4, WOOD, 1.5, edge(INK, 1))
    + at(66, 62, 24, 1, rect(-2, -40, 4, 14, INK, 1) + rect(-5.5, -28, 11, 44, WOOD, 3, edge(INK, 1.5)))
    + line('M150 22 112 77 98 63', PALE, 1.5, 'stroke-dasharray="1 5"') + disc(93, 58, 7.5, HOT, edge(INK, 1.5)),
  // Two balloons over two hands: one has just been bounced up, the other is coming down.
  'keep-it-up': () => each([[54, 28, CREAM], [112, 48, HOT]], (x, y, c) => line(`M${x} ${y + 20}q4 5 0 11`, PALE, 1.5)
      + shape(`M${x - 3} ${y + 21}l3-5 3 5z`, c, edge(INK, 1)) + oval(x, y, 13.5, 16.5, c, edge(INK, 1.5)))
    + line('M54 69v-5M45 71l-4-4M63 71l4-4', CREAM, 2) + piece(54, 83, 9.5, TEAL) + piece(116, 83, 9.5, OCHRE) + rect(-100, 93.5, 360, 4, WOOD),
  // -- batch I: tag, thin-ice, paint-the-floor --
  // A chalked floor: the star is behind whoever is "it", close on the heels of a runner.
  tag: () => rect(8, 8, 144, 84, 'none', 6, edge(PALE, 1.5))
    + shape(`M${Array.from({ length: 20 }, (_, i) => `${n(58 + (i % 2 ? 14.5 : 19) * Math.cos(i * 18 * RAD))} ${n(58 + (i % 2 ? 14.5 : 19) * Math.sin(i * 18 * RAD))}`).join('L')}z`, HOT, edge(INK, 1))
    + piece(58, 58, 10.5, BRICK) + line('M30 50h-9M27 58H16M30 66h-9', CREAM, 2)
    + piece(88, 46, 9.5, TEAL) + piece(132, 74, 9.5, OCHRE) + piece(124, 24, 9.5, SLATE),
  // The ice: whole tiles, holes where some fell, and behind each piece the cracked tile it has just left.
  'thin-ice': () => board(['###  ###', '##x #  #', '# ## x##', '##  ####', '### ## #'], (ch, c, r) => (ch === ' ' ? '' : rect(16.5 + c * 16, 10.5 + r * 16, 15, 15, ch === 'x' ? SAND : CREAM, 2)
      + (ch === 'x' ? line(`M${19 + c * 16} ${15 + r * 16}l4.5 2-1.5 3.5 5 1 2.5 2.5`, RED, 1.5) : '')))
    + piece(40, 34, 6.5, BRICK) + piece(120, 50, 6.5, TEAL),
  // Two rollers and the stripes they have painted, a bucket to pick up, and on top the bar that shows who has more.
  'paint-the-floor': () => rect(14, 8, 132, 9, INK) + rect(14, 8, 60, 9, BRICK) + rect(74, 8, 38, 9, TEAL)
    + line('M28 84V48h44', BRICK, 16) + piece(72, 48, 8.5, BRICK) + line('M136 36v38H98', TEAL, 16) + piece(98, 74, 8.5, TEAL)
    + disc(110, 46, 7, CREAM, edge(INK, 1)) + shape('M106 43.5h8l-1.4 6.5h-5.2z', RED),
  // -- batch J: sheep-dog, crowd, cat-and-mice --
  // A wooden pen at the top edge with two sheep in it, two more on their way, and the dog behind them.
  'sheep-dog': () => line('M52 40V8h56v32', WOOD, 5)
    + each([[68, 22], [93, 25], [84, 54], [60, 62]], (x, y) => oval(x, y, 9, 7.5, CREAM, edge(INK, 1.5)) + disc(x, y - 7, 3.6, INK))
    + piece(90, 84, 11, SLATE),
  // Walkers that all look the same and a lamp post; one walker points, and the one it points at turns out to be a piece.
  crowd: () => disc(82, 20, 8, INK) + disc(82, 20, 4.5, HOT)
    + line('M46 44 91 66m-6-8 6 8-10 1', CREAM, 3)
    + each([[36, 39, 6, 3], [28, 76, 6, 0], [122, 30, -6, 0], [136, 70, 0, -6], [66, 82, 4, -4]], (x, y, nx, ny) => disc(x, y, 10, CREAM, edge(INK, 1.5)) + disc(x + nx, y + ny, 2.8, INK))
    + piece(102, 71, 11, PLUM),
  // A corner of the maze: the cat, with pointed ears, a mouse with round ears beyond the wall, and a wedge of cheese.
  'cat-and-mice': () => rect(22, 10, 116, 80, CREAM, 3)
    + line('M22 54h36M58 54v18M84 10v40M84 50h12M96 90V70', INK, 3.5)
    + shape('M108 82h22V66z', WOOD, edge(INK, 1.5)) + disc(124, 77, 2, INK)
    + shape('M36.7 25.5 34.5 14.7 44.6 19.4zM59.3 25.5 61.5 14.7 51.4 19.4z', INK) + piece(48, 32, 13, BRICK)
    + disc(105, 32, 4.5, INK) + disc(119, 32, 4.5, INK) + piece(112, 40, 9, TEAL),
  // -- batch K: kite-fight, tin-can-alley, mini-golf --
  // A hole: the ball and the way it will go, a wall, a patch of sand, and the cup with its flag.
  'mini-golf': () => rect(14, 10, 132, 80, CREAM, 4) + rect(74, 10, 8, 48, INK) + oval(112, 73, 17, 8, SAND)
    + line('M52 68 94 75', INK, 2.2, 'stroke-dasharray="5 5"') + piece(40, 66, 8, TEAL)
    + disc(118, 40, 7, INK) + line('M118 40V15', INK, 2) + shape('M118 14l17 6.5-17 6.5z', RED, edge(INK, 1)),
  // The stall: two cans and the cat on a shelf, and a crosshair on one can.
  'tin-can-alley': () => rect(20, 8, 120, 84, CREAM, 3)
    + each([[46], [80]], (x) => rect(x - 10, 38, 20, 28, SAND, 0, edge(EDGE, 1)) + line(`M${x - 10} 46h20M${x - 10} 58h20`, EDGE, 1.2) + oval(x, 38, 10, 3, CREAM, edge(EDGE, 1)))
    + oval(114, 56, 10, 10.5, INK) + disc(114, 42, 7.5, INK) + shape('M107.2 42 108.5 31 113.5 36zM120.8 42 119.5 31 114.5 36z', INK) + disc(111, 41.5, 1.6, CREAM) + disc(117, 41.5, 1.6, CREAM)
    + rect(20, 66, 120, 7, WOOD, 0, edge(INK, .8))
    + disc(80, 52, 13, 'none', edge(RED, 2.5)) + line('M80 33v10M80 61v10M61 52h10M89 52h10', RED, 2.5),
  // Two kites whose strings cross, and the spark where one saws at the other.
  'kite-fight': () => line('M44 100 112 30M116 100 50 34', CREAM, 2.2)
    + each([[112, 30, 16, BRICK], [50, 34, -14, TEAL]], (x, y, turn, c) => at(x, y, turn, 1,
      line('M0 17l-4 6 6 6-4 6', CREAM, 1.5) + shape('M0-18 13 0 0 18-13 0z', c, edge(CREAM, 1.5)) + line('M0-18v36M-13 0h26', CREAM, 1)))
    + shape(`M${Array.from({ length: 8 }, (_, i) => `${n(79.5 + (i % 2 ? 4 : 10) * Math.cos(i * 45 * RAD))} ${n(63.5 + (i % 2 ? 4 : 10) * Math.sin(i * 45 * RAD))}`).join('L')}z`, HOT, edge(INK, 1)),

  // ---------- more card games ----------
  // A trick of four. Three hearts, and the small spade takes it (the ring): spades are trump.
  'call-break': () => each([[35, 'Q', 'h', 54], [65, '9', 'h', 54], [95, '3', 's', 44], [125, 'K', 'h', 54]], (x, rank, suit, y) => card(x, y, 0, 1.35, face(rank, suit)))
    + rect(76, 18.2, 38, 51.6, 'none', 5, edge(HOT, 2.5)),

  // The cards nobody wants: a heart, and the Queen of spades.
  hearts: () => shape(SUITS.h, HOT, `transform="translate(58 53) scale(5.4)" ${edge(INK, .3)}`)
    + card(116, 52, 9, 1.75, face('Q', 's')),

  // "I will take two": the bid in a bubble, and exactly two tricks lying under it.
  judgement: () => card(34, 56, -12, 1.45, face('A', 's')) + card(58, 53, 2, 1.45, face('7', 'd'))
    + rect(92, 8, 50, 32, CREAM, 8) + shape('M104 38l-8 13 18-13z', CREAM) + word(117, 24.5, '2', 22)
    + each([[100, 72], [132, 72]], (x, y) => back(x - 4, y - 2, -8, .8) + back(x, y, 4, .8)),

  // The four tens: the cards the two pairs fight over.
  mendikot: () => each([[-21, 's'], [-7, 'h'], [7, 'c'], [21, 'd']], (a, suit) =>
    card(n(80 + 95 * Math.sin(a * RAD)), n(147 - 95 * Math.cos(a * RAD)), a, 1.55, face('10', suit))),

  // A book of four sevens, and a hook on a line over the pond.
  'go-fish': () => each([[30, 's'], [46, 'h'], [62, 'c'], [78, 'd']], (x, suit) => card(x, 58, 0, 1.3, face('7', suit)))
    + line('M128 0v52a9 9 0 0 1-18 0', CREAM, 2.5) + shape('M110 52l-5 3 5-11z', CREAM)
    + back(128, 76, 8, .95),

  // A hand held out, face down, and the one card nobody wants half way out of it.
  'old-maid': () => back(42, 62, -17, 1.45) + back(63, 57, -6, 1.45) + card(87, 43, 5, 1.45, face('Q', 's')) + back(109, 61, 17, 1.45),

  // A pair of nines on the table, a pair of kings on top of it, and the crown for whoever is out first.
  president: () => card(44, 62, -14, 1.3, face('9', 's')) + card(62, 60, -4, 1.3, face('9', 'h'))
    + card(88, 50, 6, 1.5, face('K', 'c')) + card(112, 50, 14, 1.5, face('K', 'd'))
    + shape('M22 30l4-18 8 10 7-13 7 13 8-10 4 18z', OCHRE, edge(CREAM, 1.5)),

  // Two eights, one on the other, and the shout.
  snap: () => card(52, 54, -8, 1.75, face('8', 'd')) + card(84, 52, 6, 1.75, face('8', 's'))
    + each([[118, 20, 132, 10], [124, 34, 142, 31], [120, 48, 134, 56]], (a, b, c, d) => line(`M${a} ${b}L${c} ${d}`, HOT, 3.5)),

  // The card to beat, the next card face down, and the two guesses between them.
  'higher-lower': () => card(42, 52, -4, 1.75, face('7', 'h')) + back(118, 52, 4, 1.75)
    + shape('M80 22l13 18h-26z', CREAM) + shape('M80 82l13-18h-26z', HOT),

  // A King that stays, an Ace nobody wants, and the swap between them.
  'chase-the-ace': () => card(40, 52, -6, 1.75, face('K', 'h')) + card(120, 52, 6, 1.75, face('A', 's'))
    + line('M68 42h24l-7-6m7 6l-7 6', CREAM, 3) + line('M92 64h-24l7-6m-7 6l7 6', HOT, 3),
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
