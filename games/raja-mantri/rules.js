// Raja Mantri Chor Sipahi rules. Pure: no DOM and no timers. The time is passed in, in milliseconds, so Node
// can test them (test/more-party.test.js).
import { shuffle } from '../../kit/rules.js';

// The four chits: [key, the Hindi name, the English word, what the chit is worth].
export const ROLES = [['raja', 'Raja', 'king', 1000], ['mantri', 'Mantri', 'minister', 800], ['sipahi', 'Sipahi', 'soldier', 500], ['chor', 'Chor', 'thief', 0]];
export const WORTH = Object.fromEntries(ROLES.map(([key, , , worth]) => [key, worth]));
// One line for both screens that says each Hindi name with its English word: "Raja (king) 1000, ...".
export const LEGEND = `${ROLES.map(([, name, english, worth]) => `${name} (${english}) ${worth}`).join(', ')}.`;

// Times are in ms. ms: the Mantri's time to find the Chor. show: how long the open chits stay up.
export const TUNE = { rounds: 6, ms: 20000, show: 4000 };
export const QUICK_TUNE = { rounds: 2, ms: 4000, show: 1200 };

// phase: 'guess' (the Mantri is looking for the Chor), 'show' (all four chits are open) or 'over'.
// roles: id -> the key of that player's chit. pick: who the Mantri named, or null. right: the pick was the Chor.
// gains: id -> points for this round. at: when the phase ends by itself.
export function newGame(ids, now, rnd = Math.random, tune = TUNE) {
  const s = { ids: [...ids], tune, round: 0, totals: new Map(ids.map((id) => [id, 0])) };
  deal(s, now, rnd);
  return s;
}

function deal(s, now, rnd) {
  const chits = shuffle(ROLES.map(([key]) => key), rnd);
  s.round++;
  s.roles = new Map(s.ids.map((id, i) => [id, chits[i]]));
  s.phase = 'guess';
  s.pick = null;
  s.right = false;
  s.gains = new Map();
  s.at = now + s.tune.ms;
}

export const holder = (s, role) => s.ids.find((id) => s.roles.get(id) === role);

// The two players the Mantri picks from, in the order they sit: that order gives nothing away.
export const suspects = (s) => s.ids.filter((id) => ['sipahi', 'chor'].includes(s.roles.get(id)));

// Right: everyone keeps the worth of their chit. Wrong, or no answer: the Mantri gets 0 and the Chor the Mantri's 800.
function settle(s, pick, now) {
  s.pick = pick;
  s.right = pick != null && s.roles.get(pick) === 'chor';
  s.gains = new Map(s.ids.map((id) => {
    const role = s.roles.get(id);
    return [id, s.right || role === 'raja' || role === 'sipahi' ? WORTH[role] : role === 'chor' ? WORTH.mantri : 0];
  }));
  for (const [id, won] of s.gains) s.totals.set(id, s.totals.get(id) + won);
  s.phase = 'show';
  s.at = now + s.tune.show;
}

// The Mantri names the Chor. Only the Mantri may, once, and only one of the two hidden players. Returns true when it counted.
export function guess(s, id, pick, now) {
  if (s.phase !== 'guess' || s.roles.get(id) !== 'mantri' || !suspects(s).includes(pick)) return false;
  settle(s, pick, now);
  return true;
}

// Move the game on to the time `now`. Returns the phase that just began ('show', 'guess', 'over') or null.
// A Mantri who does not answer in time (or is away) has guessed wrong.
export function tick(s, now, rnd = Math.random) {
  if (s.phase === 'over' || now < s.at) return null;
  if (s.phase === 'guess') { settle(s, null, now); return 'show'; }
  if (s.round >= s.tune.rounds) { s.phase = 'over'; return 'over'; }
  deal(s, now, rnd);
  return 'guess';
}
