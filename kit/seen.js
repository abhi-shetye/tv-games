// What this TV has already shown: quiz questions and words. It is kept between games, so nothing comes back
// until everything else in the list has had its turn. It stays in this browser and is sent nowhere.
import { shuffle } from './rules.js';

// The list with what was never shown first (shuffled), then what was shown, longest ago first.
// seen: keys in the order they were shown. Pass rnd to make it repeatable in a test.
export function freshFirst(list, seen, keyOf = String, rnd = Math.random) {
  const when = new Map(seen.map((key, i) => [key, i]));
  return shuffle(list, rnd).sort((a, b) => (when.get(keyOf(a)) ?? -1) - (when.get(keyOf(b)) ?? -1));
}

// The memory of one game. order(list) puts the list in the order above; add(items) notes what was shown.
export function memory(name, keyOf = String) {
  const STORE = `tvg.seen.${name}`;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(STORE)); } catch { /* private mode or bad data: nothing is remembered */ }
  if (!Array.isArray(seen)) seen = [];
  return {
    order: (list, rnd) => freshFirst(list, seen, keyOf, rnd),
    add(items) {
      const keys = items.map(keyOf);
      seen = [...seen.filter((key) => !keys.includes(key)), ...keys].slice(-5000);
      try { localStorage.setItem(STORE, JSON.stringify(seen)); } catch { /* private mode: it lasts for this game only */ }
    },
  };
}
