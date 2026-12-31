// Light Trails on a phone: the same swipe pad as Snake Arena.
import { pad } from '../snake-arena/phone.js';

export default (ctx) => pad(ctx, { hint: 'Swipe the way to go', play: 'Swipe the way you want to go. Do not touch a line.', out: 'You are out this round.' });
