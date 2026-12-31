// Reflex rules. Pure: no DOM and no timers. The time is passed in, in milliseconds, so Node can test them
// (test/more-party.test.js).
import { addPoints, rankBy } from '../../kit/rules.js';

// Times are in ms. lead: the pause before the first round. wait: how long "Wait for it..." lasts, from and to.
// limit: how long after the signal a tap still counts. show: how long the result stays up.
export const TUNE = { rounds: 5, lead: 3000, wait: [2000, 6000], limit: 3000, show: 3000 };
export const QUICK_TUNE = { rounds: 2, lead: 500, wait: [500, 1500], limit: 3000, show: 1200 };

// phase: 'ready' (before the first round), 'wait' (no signal yet), 'go' (the signal is up), 'show' (the result)
// or 'over'. at: when the phase ends by itself. taps: id -> ms from the signal to the tap. early: who tapped
// too soon. order: the last round's result, groups of ids, best first. gains: id -> points won in that round.
export function newGame(ids, now, tune = TUNE) {
  return {
    ids: [...ids], tune, round: 0, phase: 'ready', at: now + tune.lead, signalAt: 0,
    totals: new Map(ids.map((id) => [id, 0])), taps: new Map(), early: new Set(), order: [], gains: new Map(),
  };
}

// The round's order: the taps by their time (equal times share a place), then those who did not tap, then
// everyone who tapped too soon. They share the last place and score nothing: without that, a round in which
// everyone jumps the signal would pay everyone the most.
function finish(s, now) {
  const slow = s.ids.filter((id) => !s.taps.has(id) && !s.early.has(id));
  const soon = s.ids.filter((id) => s.early.has(id));
  s.order = [...rankBy([...s.taps].map(([id, ms]) => [id, -ms])), slow, soon].filter((group) => group.length);
  const won = addPoints(new Map(), s.order);
  s.gains = new Map(s.ids.map((id) => [id, s.early.has(id) ? 0 : won.get(id)]));
  for (const [id, n] of s.gains) s.totals.set(id, s.totals.get(id) + n);
  s.phase = 'show';
  s.at = now + s.tune.show;
  return 'show';
}

// Move the game on to the time `now`. present: the ids of the players who are not away; a round never waits
// for anyone else. Returns the phase that just began ('wait', 'go', 'show', 'over') or null.
export function tick(s, now, present = s.ids, rnd = Math.random) {
  if (s.phase === 'over') return null;
  const left = present.filter((id) => !s.taps.has(id) && !s.early.has(id)).length; // players still to tap
  if (s.phase === 'go' && (now >= s.at || !left)) return finish(s, now);
  if (s.phase === 'wait' && s.early.size && !left) return finish(s, now); // everyone here tapped too soon: no signal is needed
  if (now < s.at) return null;
  if (s.phase === 'wait') {
    s.phase = 'go';
    s.signalAt = now; // the taps are timed from the moment the signal goes up
    s.at = now + s.tune.limit;
    return 'go';
  }
  if (s.phase === 'show' && s.round >= s.tune.rounds) { s.phase = 'over'; return 'over'; }
  s.round++;
  s.phase = 'wait';
  s.taps = new Map();
  s.early = new Set();
  s.order = [];
  s.gains = new Map();
  s.at = now + s.tune.wait[0] + rnd() * (s.tune.wait[1] - s.tune.wait[0]);
  return 'wait';
}

// A player taps. Returns 'early' (before the signal: a false start), 'tap' (the time is in s.taps) or null
// when the tap does not count: only a player's first tap of a round does.
export const FLOOR = 100; // ms: nobody reacts faster than this, so a tap this close behind the signal was a guess
export function tap(s, id, now) {
  if (!s.totals.has(id) || s.early.has(id) || s.taps.has(id)) return null;
  if (s.phase === 'wait' || (s.phase === 'go' && now - s.signalAt < FLOOR)) { s.early.add(id); return 'early'; }
  if (s.phase !== 'go') return null;
  s.taps.set(id, Math.max(0, Math.round(now - s.signalAt)));
  return 'tap';
}

// Where a player came in the last round, counted from 1; players in one group share the place.
export function placeOf(s, id) {
  let ahead = 0;
  for (const group of s.order) {
    if (group.includes(id)) return ahead + 1;
    ahead += group.length;
  }
  return null;
}
