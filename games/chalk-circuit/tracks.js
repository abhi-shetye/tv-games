// The tracks of Chalk Circuit. Edit these or add your own; `node --test` checks every track in this file.
//
// A track is a closed line through `points`, drawn in a box 1600 wide and 840 high (x grows to the right, y grows
// downward). The game rounds the corners for you. Rules of thumb:
// - The first point is the start line, and the cars drive toward the second point. Keep the 350 units before the
//   start line almost straight: that is where the cars line up.
// - Keep every point at least 90 units from the edge of the box, and two stretches of road at least 150 apart
//   unless they cross on purpose.
// - `width` is the width of the road. `dice` says where the two rows of dice lie, as fractions of a lap.
// A cup is three races. With more than three tracks here, each cup picks three at random.
export const TRACKS = [
  {
    name: 'Long Loop',
    width: 120,
    dice: [0.2, 0.62],
    points: [
      [700, 130], [1000, 130], [1220, 130], [1425, 215], [1510, 420], [1425, 625], [1220, 710], [1060, 712], [930, 690],
      [800, 655], [670, 690], [540, 712], [380, 710], [175, 625], [90, 420], [175, 215], [380, 130], [520, 130],
    ],
  },
  {
    name: 'The Bean',
    width: 120,
    dice: [0.27, 0.7],
    points: [
      [640, 120], [900, 120], [1160, 125], [1380, 190], [1490, 340], [1450, 510], [1300, 590], [1130, 560], [990, 460],
      [820, 410], [650, 450], [530, 560], [430, 680], [280, 725], [140, 650], [95, 480], [120, 300], [220, 170], [400, 122],
    ],
  },
  {
    name: 'Crossover',
    width: 120,
    dice: [0.13, 0.63],
    points: [
      [125, 290], [150, 190], [245, 135], [380, 130], [520, 180], [660, 300], [800, 420], [940, 540], [1080, 660],
      [1220, 710], [1360, 690], [1450, 600], [1480, 470], [1470, 330], [1420, 220], [1320, 150], [1200, 130], [1080, 180],
      [940, 300], [800, 420], [660, 540], [520, 660], [380, 712], [250, 700], [160, 635], [125, 520], [122, 400],
    ],
  },
];
