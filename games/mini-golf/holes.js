// The nine holes of Mini Golf, as data. A hole is a floor 16 wide and 9 high with a wall all round (y grows
// downward), in units. On it:
//   tee:     [x, y], the middle of the tee. The balls stand round it, so it needs free floor 0.7 to each side,
//            1.4 above and 1.8 below.
//   cup:     [x, y], the middle of the cup.
//   walls:   [[x0, y0, x1, y1], ...], blocks a ball bounces off. At least 0.3 thick, or a fast ball gets through.
//   bumpers: [[x, y, radius], ...], round posts that bounce a ball away with all its speed.
//   sand:    [[x0, y0, x1, y1], ...], patches that slow a ball down fast.
//   gate:    { box: [x0, y0, x1, y1], move: [dx, dy], every: seconds }, a wall that slides from its box to
//            box + move and back again, once in `every` seconds.
// The holes get harder. test/v9-k.test.js checks that every one of them can be finished.
export const HOLES = [
  // 1: straight down the middle.
  { tee: [2, 4.5], cup: [13.5, 4.5] },
  // 2: a block in the way. Round it, or off a side wall.
  { tee: [2, 4.5], cup: [13.5, 4.5], walls: [[7.7, 2.6, 8.3, 6.4]] },
  // 3: two long walls make an S.
  { tee: [2, 2.6], cup: [13.6, 6.6], walls: [[5.2, 0, 5.6, 5.8], [10.4, 3.2, 10.8, 9]] },
  // 4: three bumpers stand guard before the cup.
  { tee: [2, 4.5], cup: [14, 4.5], bumpers: [[8, 4.5, 0.55], [10.6, 2.7, 0.55], [10.6, 6.3, 0.55]] },
  // 5: sand across the straight way. Through it with a hard putt, or round it off a side wall.
  { tee: [2, 4.5], cup: [13.5, 4.5], sand: [[6, 2.2, 10.5, 6.8]] },
  // 6: a gate slides up and down in the gap of a wall.
  { tee: [2, 4.5], cup: [13.5, 4.5], walls: [[8.8, 0, 9.2, 2.5], [8.8, 6.5, 9.2, 9]], gate: { box: [8.8, 2.5, 9.2, 4.5], move: [0, 2], every: 4 } },
  // 7: the cup is in a pen that opens at the far side, and a bumper stands on the way there.
  { tee: [2, 4.5], cup: [12.9, 4.5], walls: [[11, 2.6, 11.4, 6.4], [11, 2.6, 14.6, 3], [11, 6, 14.6, 6.4]], bumpers: [[6.5, 4.5, 0.6]] },
  // 8: a zigzag, with sand in the first bend and a bumper in the second.
  { tee: [2, 6.2], cup: [14, 2], walls: [[4.6, 3, 5, 9], [9.2, 0, 9.6, 6]], sand: [[5.6, 0.4, 8.6, 2.4]], bumpers: [[12.2, 6.6, 0.5]] },
  // 9: all of it: a gate, three bumpers, and the cup in the sand.
  {
    tee: [2, 4.5], cup: [14, 4.5], walls: [[6, 0, 6.4, 3], [6, 6, 6.4, 9]], gate: { box: [6, 3, 6.4, 4.5], move: [0, 1.5], every: 3 },
    bumpers: [[9.4, 3, 0.5], [9.4, 6, 0.5], [11.4, 4.5, 0.5]], sand: [[12.6, 2.9, 15.4, 6.1]],
  },
];
