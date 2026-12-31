// Mole Patch rules. Pure: no DOM and no timers. The time is passed in, in milliseconds, so Node can test them
// (test/more-party.test.js).

// Times are in ms. wait: the pause before a pop, from and to. stay: how long the first and the last pop stay up.
// forgive: a tap this soon after a hole emptied costs nothing. lock: how long a wrong tap locks a phone's pad.
export const TUNE = { pops: 25, lead: 2500, wait: [600, 1600], stay: [1400, 800], forgive: 300, lock: 600 };
export const QUICK_TUNE = { ...TUNE, pops: 6, lead: 500, wait: [300, 600] };

// The plan of a game: for every pop its hole (0 to 8, row by row), whether it is the hedgehog, the wait before it
// and how long it stays. One pop in every five is the hedgehog, never the very first. No hole comes twice running.
export function plan(rnd = Math.random, tune = TUNE) {
  const out = [];
  let hog = -1;
  for (let i = 0; i < tune.pops; i++) {
    if (i % 5 === 0) hog = i + 5 > tune.pops ? -1 : i ? i + Math.floor(rnd() * 5) : 1 + Math.floor(rnd() * 4);
    let hole = Math.floor(rnd() * 9);
    if (i && hole === out[i - 1].hole) hole = (hole + 1 + Math.floor(rnd() * 8)) % 9;
    out.push({
      hole, hog: i === hog,
      wait: tune.wait[0] + rnd() * (tune.wait[1] - tune.wait[0]),
      stay: tune.stay[0] + (tune.stay[1] - tune.stay[0]) * (tune.pops > 1 ? i / (tune.pops - 1) : 0),
    });
  }
  return out;
}

// n: how many pops have started. up: one is out of its hole now (it is pops[n - 1]). at: when the next thing
// happens by itself. gone: the hole that emptied last, { hole, hog, at, by } (by: who took it, or null).
export function newGame(ids, now, rnd = Math.random, tune = TUNE) {
  const pops = plan(rnd, tune);
  return {
    tune, pops, n: 0, up: false, upAt: 0, at: now + tune.lead + pops[0].wait, gone: null, over: false,
    pts: new Map(ids.map((id) => [id, 0])), lock: new Map(ids.map((id) => [id, 0])),
  };
}

export const current = (s) => (s.up ? s.pops[s.n - 1] : null);

function down(s, now, by) {
  const pop = s.pops[s.n - 1];
  s.up = false;
  s.gone = { hole: pop.hole, hog: pop.hog, at: now, by };
  if (s.n >= s.pops.length) s.over = true;
  else s.at = now + s.pops[s.n].wait;
  return s.over ? 'over' : 'gone';
}

// Move the game on to the time `now`. Returns what happened: 'pop' (one came out), 'gone' (it went down by
// itself), 'over' (the last one went down) or null. The next time is counted from now, so a TV that stalled
// for a moment does not skip a pop.
export function tick(s, now) {
  if (s.over || now < s.at) return null;
  if (s.up) return down(s, now, null);
  s.up = true;
  s.n++;
  s.upAt = now;
  s.at = now + s.pops[s.n - 1].stay;
  return 'pop';
}

// A player taps a hole. Returns 'hit' (a mole: 1 point), 'hog' (the hedgehog: 2 points gone), 'late' (the hole
// emptied a moment ago: forgiven), 'miss' (an empty hole: 1 point gone and the pad is locked for a moment), or
// null when the tap does not count (a locked pad, a hole that is not there, the game is over).
export function tap(s, id, hole, now) {
  if (s.over || !s.pts.has(id) || !Number.isInteger(hole) || hole < 0 || hole > 8 || now < s.lock.get(id)) return null;
  const add = (n) => s.pts.set(id, Math.max(0, s.pts.get(id) + n)); // points never go below 0
  const pop = current(s);
  if (pop && pop.hole === hole) {
    add(pop.hog ? -2 : 1);
    down(s, now, id);
    return pop.hog ? 'hog' : 'hit';
  }
  if (s.gone && s.gone.hole === hole && now - s.gone.at <= s.tune.forgive) return 'late';
  add(-1);
  s.lock.set(id, now + s.tune.lock);
  return 'miss';
}
