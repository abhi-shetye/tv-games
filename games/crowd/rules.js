// Crowd: thirty or so walkers that all look the same. Every player steers one of them, and nobody is told which.
// Touch the four lamp posts to win the round; point out another player on the way, but never a stranger.
// The field is 16 by 9 units. No DOM and no timers, so Node can test it (test/v9-j.test.js).
import { shuffle } from '../../kit/rules.js';
import { body, walk, keepIn, apart } from '../../kit/field.js';

export const W = 16, H = 9; // the field, units
export const R = 0.3; // a walker's radius, units
export const POSTS = [[3.2, 2.3], [12.8, 2.3], [3.2, 6.7], [12.8, 6.7]]; // the lamp posts: top left, top right, bottom left, bottom right
export const POST_R = 0.2; // a lamp post's radius, units
export const TOUCH = 0.85; // a walker this near the middle of a post has touched it, units
export const REACH = 4, CONE = Math.PI / 3; // Point: how far it looks (units), and how far to each side of straight ahead (radians)
export const POINT_WAIT = 1.2; // seconds between two points by one player, so a double tap does not point twice
export const PACE = 2.4; // units a second: every walker walks at this pace, a player's too
const TILT = 0.35; // a stick pushed further than this walks; less than this stands still
const LIMIT = 90, QUICK_LIMIT = 8; // seconds
const REST = [0.4, 3.5]; // a stranger stands for this long between two walks: seconds, from and to
const GIVE_UP = 9; // a stranger drops a walk that takes longer than this, seconds: nobody pushes at a crowd for ever
const TO_POST = 0.4; // the share of a stranger's walks that go to a lamp post
const FEWEST = 30, BASE = 18, EACH = 2; // walkers in all: the fewest, or so many plus so many for each player

export const crowdOf = (players) => Math.max(FEWEST, BASE + EACH * players);

function pairs(list, fn) {
  for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) fn(list[i], list[k]);
}

// A stranger picks where to walk next: up to a lamp post, or to any spot on the field.
function aim(w, rnd) {
  if (rnd() < TO_POST) {
    const [x, y] = POSTS[Math.floor(rnd() * POSTS.length)], a = rnd() * Math.PI * 2, far = POST_R + R + rnd() * 0.3;
    w.tx = x + Math.cos(a) * far; w.ty = y + Math.sin(a) * far;
  } else { w.tx = R + rnd() * (W - 2 * R); w.ty = R + rnd() * (H - 2 * R); }
  w.walking = true;
  w.wait = GIVE_UP;
}

// A walker is a body with a: the way it faces; who: its player, or -1 for a stranger. The players' walkers are
// spread through the list by chance, so nothing but the way a walker moves gives a player away.
export function newRound(players, quick = false, rnd = Math.random) {
  const walkers = Array.from({ length: crowdOf(players) }, () => body(R + rnd() * (W - 2 * R), R + rnd() * (H - 2 * R), R, { a: rnd() * Math.PI * 2, who: -1, walking: false, wait: rnd() * REST[1], tx: 0, ty: 0 }));
  for (const w of walkers) if (rnd() < 0.5) aim(w, rnd); // half the strangers are on their way when the round starts
  for (let pass = 0; pass < 10; pass++) pairs(walkers, apart); // nobody starts on top of another
  const seats = shuffle(walkers.map((_, k) => k), rnd).slice(0, players);
  seats.forEach((k, who) => { walkers[k].who = who; });
  return {
    t: 0, limit: quick ? QUICK_LIMIT : LIMIT, walkers, seats, outs: [], shot: null, // seats[who]: that player's walker; outs: players in the order they went out; shot: the last point
    players: seats.map(() => ({ alive: true, got: POSTS.map(() => false), pointedAt: -99 })),
  };
}

export const postsOf = (s, who) => s.players[who].got.filter(Boolean).length;

// The stick of a player's walker: x and y from -1 to 1. One pace for everyone: a walker walks or stands.
export function steer(s, who, x, y) {
  const w = s.walkers[s.seats[who]];
  if (!w || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  const len = Math.hypot(x, y);
  [w.sx, w.sy] = len > TILT ? [x / len, y / len] : [0, 0];
  return true;
}

// Point at the walker nearest in front of you. False when you may not (out, too soon after the last point, or
// the last player in the round: it is over).
// Else { at, hit, out }: the walker pointed at (-1: nobody is in front of you, and nothing happens), the player
// who steers it (-1: a stranger), and the player who is out: the one you found, or you for pointing at a stranger.
export function point(s, who) {
  const me = s.players[who];
  if (!me || !me.alive || s.t - me.pointedAt < POINT_WAIT || s.players.filter((p) => p.alive).length < 2) return false;
  const w = s.walkers[s.seats[who]];
  let at = -1, best = REACH;
  s.walkers.forEach((o, k) => {
    if (o === w || (o.who >= 0 && !s.players[o.who].alive)) return; // not yourself, and not a player who is out already
    const far = Math.hypot(o.x - w.x, o.y - w.y), turn = Math.atan2(o.y - w.y, o.x - w.x) - w.a;
    if (far < best && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= CONE) { best = far; at = k; }
  });
  if (at < 0) return { at, hit: -1, out: -1 };
  const hit = s.walkers[at].who, out = hit >= 0 ? hit : who;
  me.pointedAt = s.t;
  s.players[out].alive = false;
  s.outs.push(out);
  s.shot = { from: s.seats[who], at, t: s.t };
  return { at, hit, out };
}

// One step of a stranger: it stands a while, walks to its spot, stands again.
function stroll(w, dt, rnd) {
  w.wait -= dt;
  if (w.walking && (Math.hypot(w.tx - w.x, w.ty - w.y) < 0.2 || w.wait <= 0)) { w.walking = false; w.wait = REST[0] + rnd() * (REST[1] - REST[0]); }
  else if (!w.walking && w.wait <= 0) aim(w, rnd);
  const dx = w.tx - w.x, dy = w.ty - w.y, far = Math.hypot(dx, dy);
  [w.sx, w.sy] = w.walking && far > 0 ? [dx / far, dy / far] : [0, 0];
}

// One step. Returns { touched: [[who, post], ...] new lamp posts, done: the round is over }.
// The round is over when a player has all four posts, when one player is left, or when the time is up.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  const touched = [], posts = POSTS.map(([x, y]) => ({ x, y, r: POST_R }));
  for (const w of s.walkers) {
    if (w.who < 0) stroll(w, dt, rnd);
    else if (!s.players[w.who].alive) { w.sx = 0; w.sy = 0; } // a player who is out stands where they were found
    walk(w, dt, PACE);
    if (Math.hypot(w.vx, w.vy) > PACE * 0.3) w.a = Math.atan2(w.vy, w.vx); // it faces the way it walks
  }
  pairs(s.walkers, apart);
  for (const w of s.walkers) {
    for (const post of posts) apart(w, post, 1); // a walker goes round a lamp post
    keepIn(w, 0, 0, W, H);
  }
  s.seats.forEach((k, who) => {
    const me = s.players[who], w = s.walkers[k];
    if (!me.alive) return;
    POSTS.forEach(([x, y], i) => { if (!me.got[i] && Math.hypot(w.x - x, w.y - y) < TOUCH) { me.got[i] = true; touched.push([who, i]); } });
  });
  const alive = s.players.filter((p) => p.alive);
  return { touched, done: s.t >= s.limit || alive.length <= 1 || alive.some((p) => p.got.every(Boolean)) };
}

// The order of the round: the players still in it by lamp posts touched (equal counts share a place), then the
// players who went out, the last one out first.
export function order(s) {
  const alive = s.players.flatMap((p, who) => (p.alive ? [who] : []));
  const counts = [...new Set(alive.map((who) => postsOf(s, who)))].sort((a, b) => b - a);
  return [...counts.map((c) => alive.filter((who) => postsOf(s, who) === c)), ...[...s.outs].reverse().map((who) => [who])];
}
