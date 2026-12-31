// Keep It Up: everyone plays together. Balloons drift down, and every player has a hand along the bottom of the
// screen to bounce them up again. The field is 16 wide and 9 high, measured from its top left. No DOM and no
// timers, so Node can test it (test/v9-h.test.js).
import { rankBy } from '../../kit/rules.js';

export const W = 16, H = 9;
export const HAND_Y = 8.2; // from the top to the middle of every hand
export const BALLOON = 0.5; // a balloon's radius
export const FALL = 2; // units a second: the fastest a balloon drifts down
export const PULL = 3.5; // units a second, every second: how soon a bounced balloon turns back down
export const UP = 5; // units a second: the speed a hand sends a balloon up with
export const SIDE = 2.5; // units a second sideways from a hit with the very edge of a hand
export const WOBBLE = 1.5; // units a second either way: no bounce goes quite where it was sent, so no hand can just wait
export const DRAG = 0.8; // the share of its sideways speed a balloon loses in a second
export const REST = 1; // seconds a hand rests after a bounce: a full row of hands cannot simply stand under everything
export const EVERY = 12; // seconds between new balloons
export const LIVES = 3; // balloons the room may let land
export const LIMIT = 120; // seconds a game lasts at most

// A hand's radius: big in a small room, and never much under a third of a unit.
export const handSize = (players) => Math.max(0.36, Math.min(0.55, 4 / players));
// Balloons that come at a time: one for every four players, so a full room has as much to do as a small one.
export const batch = (players) => Math.ceil(players / 4);

// due: when the next balloons come. A hand: x, n (the bounces it has made) and rest (seconds until it can bounce
// again). A balloon: x, y and its speed.
export function newGame(players, limit = LIMIT) {
  return {
    t: 0, limit, lives: LIVES, due: 0, r: handSize(players), per: batch(players), balloons: [],
    hands: Array.from({ length: players }, (_, i) => ({ x: (W * (i + 0.5)) / players, n: 0, rest: 0 })),
  };
}

// A new balloon comes in over the top edge, somewhere along it.
const newBalloon = (rnd) => ({ x: BALLOON + rnd() * (W - BALLOON * 2), y: -BALLOON - rnd() * 2, vx: (rnd() - 0.5) * 1.5, vy: FALL * 0.6 });

// A phone's touchpad: one number from 0 (the left edge) to 1 (the right edge). The hand is there at once.
// False, and nothing changes, for anything that is not a number.
export function reach(s, who, x) {
  const hand = s.hands[who];
  if (!hand || !Number.isFinite(x)) return false;
  hand.x = s.r + Math.min(1, Math.max(0, x)) * (W - s.r * 2);
  return true;
}

// One step. Returns { bounced, landed, added }: whose hands bounced a balloon (once for each balloon), how many
// balloons landed, and how many new ones came.
export function step(s, dt, rnd = Math.random) {
  const e = { bounced: [], landed: 0, added: 0 };
  s.t += dt;
  for (; s.t >= s.due; s.due += EVERY) for (let k = 0; k < s.per; k++) { s.balloons.push(newBalloon(rnd)); e.added++; }
  for (const hand of s.hands) hand.rest = Math.max(0, hand.rest - dt);
  for (const b of s.balloons) {
    b.vy = Math.min(FALL, b.vy + PULL * dt);
    b.vx -= b.vx * DRAG * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < BALLOON) { b.x = BALLOON; b.vx = Math.abs(b.vx); }
    if (b.x > W - BALLOON) { b.x = W - BALLOON; b.vx = -Math.abs(b.vx); }
    if (b.vy > 0) { // on its way down: the nearest rested hand that touches it sends it up
      let who = -1, near = BALLOON + s.r;
      s.hands.forEach((hand, i) => { const d = Math.hypot(b.x - hand.x, b.y - HAND_Y); if (!hand.rest && d < near) { near = d; who = i; } });
      if (who >= 0) {
        b.vy = -UP;
        b.vx = Math.max(-1, Math.min(1, (b.x - s.hands[who].x) / (BALLOON + s.r))) * SIDE + (rnd() * 2 - 1) * WOBBLE;
        s.hands[who].n++;
        s.hands[who].rest = REST;
        e.bounced.push(who);
      }
    }
    if (b.y + BALLOON < H) continue;
    e.landed++; // on the floor: a life, and another balloon comes in its place
    s.lives = Math.max(0, s.lives - 1);
    Object.assign(b, newBalloon(rnd));
  }
  return e;
}

// The game is over with the last life, or when its time is up.
export const over = (s) => s.lives <= 0 || s.t >= s.limit;

// All the bounces of the room.
export const total = (s) => s.hands.reduce((sum, hand) => sum + hand.n, 0);

// The final order as groups of players, best first: by each player's own bounces.
export const order = (s) => rankBy(s.hands.map((hand, who) => [who, hand.n]));
