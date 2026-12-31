// Rock Paper Scissors for a whole table: everyone picks in secret, and you score a point for every player
// whose hand you beat.
// Pure rules: no DOM and no timers, so Node can test them (test/more-cards.test.js).

export const ROUNDS = 7;
export const HANDS = ['Rock', 'Paper', 'Scissors']; // a pick is 0, 1 or 2
const MANY = ['rocks', 'papers', 'scissors'];

// Rock beats scissors, scissors beats paper, paper beats rock: each hand beats the one before it, going round.
export const beats = (a, b) => (a - b + 3) % 3 === 1;

export const newGame = (players, rounds = ROUNDS) => ({ scores: Array(players).fill(0), round: 0, rounds, picks: null, result: null, over: false });

// Start the next round: nobody has picked yet.
export function begin(s) {
  if (s.over || s.picks) return false;
  s.round++;
  s.picks = Array(s.scores.length).fill(null);
  s.result = null;
  return true;
}

// A pick may be changed until the round is shown.
export function pick(s, who, hand) {
  if (!s.picks || !Number.isInteger(who) || who < 0 || who >= s.picks.length || ![0, 1, 2].includes(hand)) return false;
  s.picks[who] = hand;
  return true;
}

// Show the round. A player who did not pick scores nothing and is beaten by nobody.
// Returns { picks, won, lost, counts }: won and lost say how many players each player beat and lost to,
// counts how many picked each hand.
export function reveal(s) {
  if (!s.picks) return null;
  const picks = s.picks;
  const tally = (wins) => picks.map((a) => (a == null ? 0 : picks.filter((b) => b != null && (wins ? beats(a, b) : beats(b, a))).length));
  s.result = { picks, won: tally(true), lost: tally(false), counts: HANDS.map((_, hand) => picks.filter((p) => p === hand).length) };
  s.result.won.forEach((n, i) => { s.scores[i] += n; });
  s.picks = null;
  if (s.round >= s.rounds) s.over = true;
  return s.result;
}

// "5 rocks, 2 papers, 1 scissors". A hand nobody picked is left out; '' when nobody picked at all.
export const countText = (counts) => counts.map((n, hand) => (n ? `${n} ${n === 1 ? HANDS[hand].toLowerCase() : MANY[hand]}` : '')).filter(Boolean).join(', ');
