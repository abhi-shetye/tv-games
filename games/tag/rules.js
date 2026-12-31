// Tag: three games of tag on one floor of 16 by 9 units. Hot Coal: a touch passes the coal, and whoever holds it
// when it burns out is out. Catch: everyone caught becomes a catcher. Freeze: a catcher's touch freezes a runner
// and a free runner's touch thaws one. No DOM and no timers, so Node can test it (test/v9-i.test.js).
import { body, steer, walk, keepIn, apart, gap, touching } from '../../kit/field.js';
import { shuffle } from '../../kit/rules.js';

export const W = 16, H = 9; // the floor, in units
export const KINDS = ['coal', 'catch', 'freeze']; // the three rounds, in this order
const SPEED = 4.5; // units a second
const EDGE = 1.12; // whoever is "it" (the coal's holder, a catcher) is this many times as quick
const REACH = 0.08; // units between two pieces that still count as a touch
export const FUSE = 12, FUSE_QUICK = 3; // seconds the first coal burns
const SHORTER = 0.8, FUSE_MIN = 1 / 3; // each coal burns this share of the one before, down to this share of the first
export const BACK = 0.6; // seconds before the coal can go straight back to whoever passed it
export const LIMIT = { coal: 120, catch: 60, freeze: 45 }, LIMIT_QUICK = 8; // seconds: then the round is decided as it stands
export const HOLD = 1; // seconds a runner stays frozen before a touch can thaw them
export const SAFE = 0.8; // seconds after a thaw in which a runner cannot be frozen again

export const radiusFor = (n) => Math.max(0.3, 0.48 - 0.015 * n); // units: the pieces are bigger when few play

// Who is "it" when each round starts, so that the jobs go round: one holder of the coal, one catcher (two for
// nine players or more), and a quarter of the players as the catchers of Freeze. Nobody is picked twice.
export function cast(n, rnd = Math.random) {
  const line = shuffle(Array.from({ length: n }, (_, who) => who), rnd);
  return { coal: line.splice(0, 1), catch: line.splice(0, n >= 9 ? 2 : 1), freeze: line.splice(0, Math.max(1, Math.round(n / 4))) };
}

// A new round of one kind. its: the players who start as "it"; they stand in the middle and the others round them.
export function newRound(n, kind, its, quick = false, rnd = Math.random) {
  const r = radiusFor(n), turn = rnd() * Math.PI * 2, others = n - its.length, fuse = quick ? FUSE_QUICK : FUSE;
  let k = 0;
  const b = Array.from({ length: n }, (_, who) => {
    const at = its.indexOf(who), a = turn + (k / others) * Math.PI * 2;
    if (at < 0) k++;
    const [x, y] = at < 0 ? [W / 2 + Math.cos(a) * 6.4, H / 2 + Math.sin(a) * 3.4] : [W / 2 + (at - (its.length - 1) / 2) * 1.6, H / 2];
    return body(x, y, r, { it: at >= 0, out: false, frozen: false, frozenAt: 0, safe: 0, catches: 0, caughtAt: -1 });
  });
  // holder: who has the coal. fuse: seconds it still burns, of full. from, passAt: who passed it last, and when.
  return { kind, t: 0, limit: quick ? LIMIT_QUICK : LIMIT[kind], b, holder: kind === 'coal' ? its[0] : -1, first: fuse, full: fuse, fuse, from: -1, passAt: 0, outs: [] };
}

// The stick of a player: x and y from -1 to 1. False for anything else.
export const stick = (s, who, x, y) => steer(s.b[who], x, y);

// Players with the same key share a place. The list is sorted already.
const groups = (list, key) => list.reduce((out, who) => {
  const last = out[out.length - 1];
  if (last && key(last[0]) === key(who)) last.push(who); else out.push([who]);
  return out;
}, []);

const TOUCH = {
  // The coal burns down. A touch passes it; when it burns out its holder is out and someone else gets a new, shorter one.
  coal(s, live, ev, dt, rnd) {
    const holder = s.b[s.holder];
    s.fuse -= dt;
    if (s.fuse > 0) {
      const to = live.filter((who) => who !== s.holder && !(who === s.from && s.t - s.passAt < BACK) && touching(holder, s.b[who], REACH))
        .sort((a, b) => gap(holder, s.b[a]) - gap(holder, s.b[b]))[0];
      if (to === undefined) return;
      holder.it = false;
      s.b[to].it = true;
      ev.passed = [s.holder, to];
      Object.assign(s, { from: s.holder, passAt: s.t, holder: to });
      return;
    }
    holder.out = true;
    holder.it = false;
    s.outs.push(s.holder);
    ev.burned = s.holder;
    const left = live.filter((who) => who !== s.holder);
    s.holder = left.length > 1 ? left[Math.floor(rnd() * left.length)] : -1;
    if (s.holder < 0) return;
    s.b[s.holder].it = true;
    s.full = s.fuse = s.first * Math.max(FUSE_MIN, SHORTER ** s.outs.length);
    s.from = -1;
  },
  // A catcher's touch makes a runner a catcher.
  catch(s, live, ev) {
    const its = live.filter((who) => s.b[who].it);
    for (const who of live) {
      const b = s.b[who], by = b.it ? undefined : its.find((c) => touching(s.b[c], b, REACH));
      if (by === undefined) continue;
      Object.assign(b, { it: true, caughtAt: s.t });
      s.b[by].catches++;
      ev.caught.push([by, who]);
    }
  },
  // A catcher's touch freezes a runner; a free runner's touch thaws one that has been frozen for a moment.
  freeze(s, live, ev) {
    const its = live.filter((who) => s.b[who].it), runners = live.filter((who) => !s.b[who].it);
    for (const who of runners) {
      const b = s.b[who], by = b.frozen || b.safe > 0 ? undefined : its.find((c) => touching(s.b[c], b, REACH));
      if (by === undefined) continue;
      Object.assign(b, { frozen: true, frozenAt: s.t, vx: 0, vy: 0 });
      s.b[by].catches++;
      ev.frozen.push([by, who]);
    }
    for (const who of runners) {
      const b = s.b[who], by = !b.frozen || s.t - b.frozenAt < HOLD ? undefined : runners.find((f) => !s.b[f].frozen && touching(s.b[f], b, REACH));
      if (by === undefined) continue;
      Object.assign(b, { frozen: false, safe: SAFE });
      ev.thawed.push([by, who]);
    }
  },
};

// The order of a round that is over, as groups of players, best first; null while it is still on.
function orderOf(s) {
  const all = s.b.map((_, who) => who), late = s.t >= s.limit;
  if (s.kind === 'coal') {
    const still = all.filter((who) => !s.b[who].out);
    return still.length > 1 && !late ? null : [still, ...[...s.outs].reverse().map((who) => [who])].filter((g) => g.length);
  }
  const its = all.filter((who) => s.b[who].it), runners = all.filter((who) => !s.b[who].it);
  if (s.kind === 'freeze') {
    if (runners.every((who) => s.b[who].frozen)) return [its, runners].filter((g) => g.length);
    return late ? [runners, its] : null;
  }
  // Catch: the last one free wins (at the limit everyone still free shares it); then come the catchers by how
  // many they caught, and of those level, whoever was caught later.
  if (runners.length > 1 && !late) return null;
  const top = runners.length ? runners : its.filter((who) => s.b[who].caughtAt === s.t); // the last ones went in the same step
  const key = (who) => -(s.b[who].catches * 1000 + s.b[who].caughtAt);
  return [top, ...groups(its.filter((who) => !top.includes(who)).sort((a, b) => key(a) - key(b)), key)].filter((g) => g.length);
}

// One step. Returns what happened: { passed: [from, to] or null, burned: who or null, caught, frozen and thawed:
// [[by, who], ...], order: the round's order when it is over, else null }.
export function step(s, dt, rnd = Math.random) {
  s.t += dt;
  const ev = { passed: null, burned: null, caught: [], frozen: [], thawed: [], order: null };
  const live = s.b.map((_, who) => who).filter((who) => !s.b[who].out);
  for (const who of live) {
    const b = s.b[who];
    b.safe = Math.max(0, b.safe - dt);
    if (!b.frozen) walk(b, dt, SPEED * (b.it ? EDGE : 1));
  }
  TOUCH[s.kind](s, live, ev, dt, rnd);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = s.b[live[i]], b = s.b[live[j]];
      if (!a.out && !b.out) apart(a, b, a.frozen === b.frozen ? 0.5 : a.frozen ? 0 : 1); // a frozen piece is not pushed about
    }
  }
  for (const who of live) keepIn(s.b[who], 0, 0, W, H);
  ev.order = orderOf(s);
  return ev;
}
