// Light Trails on the TV: everyone draws a chalk line that never goes away. Run into a line or the frame and
// you are out; the last one drawing takes the round. The engine and the screen are Snake Arena's.
import { play } from '../snake-arena/tv.js';

export default (ctx) => play(ctx, {
  trails: true, cols: 64, rows: 35, rounds: 4,
  label: 'The table with everyone\u2019s chalk line on it. The line above it says what is happening.',
  go: 'Go! Do not touch a line or the frame.',
  wait: () => 0.085, // 12 squares a second
});
