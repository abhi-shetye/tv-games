// Small helpers for games' rules. No DOM in here, so Node can test the games that use them.

// A shuffled copy (Fisher-Yates). Pass rnd to make it repeatable in a test.
export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Scores to the ranking that ctx.end() wants: groups of ids, best first, equal scores together.
// scores: a Map, or a list of [id, number] pairs. Higher is better.
export function rankBy(scores) {
  const pairs = [...scores];
  return [...new Set(pairs.map(([, n]) => n))].sort((a, b) => b - a)
    .map((n) => pairs.filter(([, s]) => s === n).map(([id]) => id));
}
