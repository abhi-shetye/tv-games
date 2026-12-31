// Mancala, by the Kalah rules: pick up the seeds of one pit and sow them one by one round the board.
// Pure rules: no DOM and no timers, so Node can test them (test/more-board.test.js).

// pits[0..5] are player 0's pits in the order the seeds run, pits[6] is player 0's store.
// pits[7..12] and pits[13] are the same for player 1. Sowing goes up the numbers and round again,
// so pit i lies across the board from pit 12 - i.
export const store = (who) => who * 7 + 6;
const own = (who, i) => i >= who * 7 && i < who * 7 + 6;
const side = (pits, who) => pits.slice(who * 7, who * 7 + 6).reduce((a, b) => a + b, 0);

export const newGame = (seeds = 4) => ({
  pits: [0, 1].flatMap(() => [...Array(6).fill(seeds), 0]), turn: 0, last: null, over: false, winner: null,
});

export const score = (s) => [s.pits[6], s.pits[13]];

// Player `who` sows their pit n (0 to 5, counted the way the seeds run). Returns null when that is not allowed,
// else { sown, again, captured, swept }. again: the last seed fell in their store, so they play once more.
// captured: seeds taken into their store. swept: { who, seeds } when a bare side ended the game.
export function sow(s, who, n) {
  if (s.over || who !== s.turn || !Number.isInteger(n) || n < 0 || n > 5) return null;
  let i = who * 7 + n, left = s.pits[i];
  if (!left) return null;
  const res = { sown: left, again: false, captured: 0, swept: null };
  s.pits[i] = 0;
  s.last = i;
  while (left) {
    i = (i + 1) % 14;
    if (i === store(1 - who)) continue; // never into the other player's store
    s.pits[i]++;
    left--;
  }
  if (i === store(who)) res.again = true;
  else if (own(who, i) && s.pits[i] === 1 && s.pits[12 - i]) { // an empty pit of their own, with seeds across from it
    res.captured = s.pits[12 - i] + 1;
    s.pits[store(who)] += res.captured;
    s.pits[i] = s.pits[12 - i] = 0;
  }
  const bare = [0, 1].find((w) => !side(s.pits, w));
  if (bare == null) {
    if (!res.again) s.turn = 1 - who;
    return res;
  }
  const keeper = 1 - bare; // one side is bare: the other player keeps what lies on their own side
  res.swept = { who: keeper, seeds: side(s.pits, keeper) };
  s.pits[store(keeper)] += res.swept.seeds;
  s.pits.fill(0, keeper * 7, keeper * 7 + 6);
  const [a, b] = score(s);
  s.over = true;
  s.winner = a === b ? null : a > b ? 0 : 1;
  return res;
}

// The host skipped this turn.
export const pass = (s) => { if (!s.over) s.turn = 1 - s.turn; };

// What a move did, in words. you: the text is for the player who made it ("You sowed 5 and go again.").
export function story(res, name, you = false) {
  const head = `${you ? 'You' : name} sowed ${res.sown}`;
  return res.captured ? `${head} and captured ${res.captured}.` : res.again ? `${head} and ${you ? 'go' : 'goes'} again.` : `${head}.`;
}
