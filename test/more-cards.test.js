// Rule tests for Sevens, Twenty-One and Rock Paper Scissors. Run them with node --test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankBy, rankOf, suitOf } from '../kit/rules.js';
import * as SV from '../games/sevens/rules.js';
import * as TO from '../games/twenty-one/rules.js';
import * as RPS from '../games/rock-paper-scissors/rules.js';

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const c = (name) => 'A23456789TJQK'.indexOf(name[0]) + 13 * 'shdc'.indexOf(name[1]); // "7h" is the seven of hearts
const cards = (text) => text.split(' ').map(c);
const sum = (list) => list.reduce((a, b) => a + b, 0);

// ---------- Sevens ----------

test('sevens: all 52 cards are dealt as evenly as they go, and the 7 of hearts opens', () => {
  for (let n = 3; n <= 8; n++) {
    const s = SV.newGame(n, seeded(n));
    assert.deepEqual(s.hands.flat().sort((a, b) => a - b), Array.from({ length: 52 }, (_, i) => i), `${n} players`);
    const sizes = s.hands.map((hand) => hand.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, `${n} players: ${sizes}`);
    assert.ok(s.hands[s.turn].includes(c('7h')), 'the player with the 7 of hearts is on turn');
    assert.deepEqual(SV.playable(s, s.turn), [c('7h')], 'and must open with it');
  }
});

test('sevens: a card fits next to its suit\'s run, a player who can play must play, and wrong input is refused', () => {
  const s = SV.newGame(3, seeded(5));
  // A fixed deal: player 0 opens.
  s.hands = [cards('7h 8h 7s 2c'), cards('6h 9h Kd'), cards('5h 7d Ah')];
  s.turn = 0;
  assert.equal(SV.play(s, 0, c('7s')), null, 'the 7 of hearts comes first');
  assert.equal(SV.play(s, 1, c('6h')), null, 'not your turn');
  assert.equal(SV.pass(s, 0), false, 'a player who can play must play');
  for (const bad of [undefined, null, '19', 19.5, -1, 52, NaN, {}, [c('7h')]]) assert.equal(SV.play(s, 0, bad), null, `a card of ${JSON.stringify(bad)}`);
  assert.equal(SV.play(s, '0', c('7h')), null, 'a player who is not a number');
  assert.deepEqual(SV.play(s, 0, c('7h')), { left: 3 });
  assert.equal(SV.play(s, 0, c('8h')), null, 'one card a turn');
  assert.deepEqual(SV.playable(s, 1), [c('6h')], 'the 9 has to wait for the 8');
  assert.ok(SV.play(s, 1, c('6h')));
  assert.deepEqual(SV.playable(s, 2).sort((a, b) => a - b), cards('5h 7d').sort((a, b) => a - b), 'the next card down, or any 7');
  assert.ok(SV.play(s, 2, c('5h')));
  assert.deepEqual([s.low[1], s.high[1]], [rankOf(c('5h')), rankOf(c('7h'))]);
  assert.ok(SV.play(s, 0, c('8h')));
  assert.ok(SV.play(s, 1, c('9h')));
  assert.ok(SV.play(s, 2, c('7d')));
  assert.ok(SV.play(s, 0, c('7s')));
  // Player 1 holds only the King of diamonds: it does not fit, so the pass is allowed and the turn moves on.
  assert.deepEqual(SV.playable(s, 1), []);
  assert.equal(SV.pass(s, 2), false, 'not your turn to pass');
  assert.equal(SV.pass(s, 1), true);
  assert.equal(s.turn, 2);
  assert.equal(SV.onTable(s, c('8h')), true);
  assert.equal(SV.onTable(s, c('Kd')), false);
  assert.equal(s.last, c('7s'));
});

test('sevens: a skipped player passes, but the table never stands still', () => {
  const s = SV.newGame(3, seeded(5));
  s.hands = [cards('7h 8h'), cards('6h 9h'), cards('5h 7d')];
  s.turn = 0;
  // Only the 7 of hearts can open, and its holder has wandered off: it is played for them.
  assert.deepEqual(SV.skip(s), { who: 0, card: c('7h') });
  assert.equal(s.turn, 1);
  // Player 1 can play the 6, and player 2 could play the 7 of diamonds: the skip is a plain pass.
  assert.deepEqual(SV.skip(s), { who: 1, card: null });
  assert.deepEqual(s.hands[1], cards('6h 9h'));
  assert.equal(s.turn, 2);
  // Two players who are away cannot pass the turn back and forth for ever.
  const t = SV.newGame(3, seeded(5));
  t.hands = [cards('7h 8h Ks'), cards('6h 9h Qs'), cards('Kd Qd Jd')];
  t.turn = 0;
  assert.ok(SV.play(t, 0, c('7h')));
  assert.deepEqual(SV.skip(t), { who: 1, card: null }, 'player 0 could still play the 8');
  assert.equal(SV.pass(t, 2), true);
  assert.deepEqual(SV.skip(t), { who: 0, card: c('8h') }, 'everyone else has passed since the last card: a card is played');
  assert.equal(t.passes, 0);
  // A skip of the last card ends the game.
  const u = SV.newGame(3, seeded(5));
  u.hands = [cards('7h'), cards('Kd Qd'), cards('Ks Qs')];
  u.turn = 0;
  assert.deepEqual(SV.skip(u), { who: 0, card: c('7h') });
  assert.equal(u.over, true);
  assert.equal(SV.skip(u), null);
  assert.equal(SV.play(u, 1, c('Kd')), null, 'nothing after the end');
});

test('sevens: whole games of random legal play end with one hand empty, and no card is lost', () => {
  for (let n = 3; n <= 8; n++) {
    const s = SV.newGame(n, seeded(n * 7)), rnd = seeded(n);
    let plays = 0;
    for (let guard = 0; !s.over && guard < 2000; guard++) {
      const can = SV.playable(s, s.turn);
      if (!can.length) { assert.equal(SV.pass(s, s.turn), true); continue; }
      const card = can[Math.floor(rnd() * can.length)];
      assert.ok(SV.play(s, s.turn, card));
      plays++;
      // Every suit on the table is one unbroken run through its 7, and each card is in a hand or on the table.
      const down = Array.from({ length: 52 }, (_, i) => i).filter((i) => SV.onTable(s, i));
      assert.equal(down.length, plays);
      for (const i of down) assert.ok(s.low[suitOf(i)] <= SV.SEVEN && s.high[suitOf(i)] >= SV.SEVEN);
      assert.equal(new Set([...down, ...s.hands.flat()]).size, 52);
    }
    assert.equal(s.over, true, `${n} players`);
    assert.equal(s.hands[s.winner].length, 0);
    const ranking = rankBy(s.hands.map((hand, i) => [i, -hand.length]));
    assert.deepEqual(ranking[0], [s.winner], 'the winner stands alone at the top');
    assert.equal(ranking.flat().length, n, 'everyone is in the ranking');
  }
});

test('sevens: the short game ends when a player is down to seven cards', () => {
  const s = SV.newGame(4, seeded(3), 7), rnd = seeded(4);
  for (let guard = 0; !s.over && guard < 2000; guard++) {
    const can = SV.playable(s, s.turn);
    if (can.length) SV.play(s, s.turn, can[Math.floor(rnd() * can.length)]);
    else SV.pass(s, s.turn);
  }
  assert.equal(s.over, true);
  assert.equal(s.hands[s.winner].length, 7);
  assert.ok(s.hands.every((hand) => hand.length >= 7));
});

// ---------- Twenty-One ----------

test('twenty-one: what a hand counts', () => {
  assert.equal(TO.total(cards('Ks 7h')), 17);
  assert.equal(TO.total(cards('As 6h')), 17, 'an Ace counts 11');
  assert.equal(TO.total(cards('As 6h Kd')), 17, 'or 1, whichever is better');
  assert.equal(TO.total(cards('As Ah 9d')), 21);
  assert.equal(TO.total(cards('As Ah Ad Ac')), 14);
  assert.equal(TO.total(cards('Ks Qh 5d')), 25);
  assert.equal(TO.total(cards('Js Th')), 20, 'the picture cards count ten');
  assert.equal(TO.natural(cards('As Kh')), true);
  assert.equal(TO.natural(cards('7s 7h 7d')), false, 'a 21 with three cards is not a natural');
  assert.equal(TO.natural(cards('Ks Qh')), false);
});

// A hand with the cards we want: players' hands, the dealer's two cards and the cards the pack gives next.
function fixed(m, hands, dealer, next = '') {
  TO.deal(m, seeded(1));
  const r = m.round;
  r.cards = hands.map(cards);
  r.dealer = cards(dealer);
  r.pack = (next ? cards(next) : []).reverse(); // the pack gives its last card first
  r.state = r.cards.map((x) => (TO.natural(x) ? 'stand' : 'play'));
  return r;
}

test('twenty-one: hit and stand, bust, and what is refused', () => {
  const m = TO.newMatch(3);
  assert.equal(TO.act(m, 0, 'hit'), null, 'no hand has been dealt');
  assert.equal(TO.settle(m), null);
  const r = fixed(m, ['Ks 6h', 'As Kh', '5s 6h'], '9s 8h', '9d Tc 3c');
  assert.deepEqual(m.chips, [90, 90, 90], 'everyone bets 10');
  assert.equal(TO.deal(m), false, 'no new deal while a hand is on');
  assert.deepEqual(r.state, ['play', 'stand', 'play'], 'a 21 with two cards stands by itself');
  for (const bad of [undefined, null, 'double', 'split', 1, {}]) assert.equal(TO.act(m, 0, bad), null, `"${bad}" is not a move`);
  for (const who of [-1, 3, '0', 0.5, null]) assert.equal(TO.act(m, who, 'hit'), null, `player ${who}`);
  assert.equal(TO.act(m, 1, 'hit'), null, 'a player who stands cannot hit');
  assert.deepEqual(TO.act(m, 0, 'hit'), { card: c('9d') });
  assert.equal(r.state[0], 'bust', '16 and a 9 is over 21');
  assert.equal(TO.act(m, 0, 'hit'), null, 'a bust hand is over');
  assert.equal(TO.act(m, 0, 'stand'), null);
  assert.deepEqual(TO.act(m, 2, 'hit'), { card: c('Tc') });
  assert.equal(r.state[2], 'stand', 'a hand that reaches 21 stands by itself');
  const done = TO.settle(m);
  assert.deepEqual(done.dealer, cards('9s 8h'), 'the dealer stands on 17');
  assert.deepEqual(done.result, ['bust', 'natural', 'win']);
  assert.deepEqual(done.gain, [-10, 15, 10]);
  assert.deepEqual(m.chips, [90, 115, 110]);
  assert.equal(TO.act(m, 2, 'hit'), null, 'the hand is over');
  assert.equal(TO.settle(m), null, 'a hand is paid once');
});

test('twenty-one: the dealer draws to 17, and every result pays what it should', () => {
  // The dealer has 12 and draws a 4 (16), then a 3 (19).
  let m = TO.newMatch(5);
  let r = fixed(m, ['Ks Qh', 'Ks 9h', 'Ks 8h', 'As Kh', '9s 9h'], '7s 5h', 'Td 4d 3d');
  TO.act(m, 4, 'hit'); // 18 and a ten: bust
  assert.equal(r.state[4], 'bust');
  TO.settle(m);
  assert.deepEqual(r.dealer, cards('7s 5h 4d 3d'));
  assert.deepEqual(r.result, ['win', 'push', 'lose', 'natural', 'bust']);
  assert.deepEqual(r.gain, [10, 0, -10, 15, -10]);
  assert.deepEqual(r.state, ['stand', 'stand', 'stand', 'stand', 'bust'], 'when the clock runs out, everyone still playing stands');
  // The dealer stands on a soft 17 (an Ace and a 6).
  m = TO.newMatch(2);
  r = fixed(m, ['Ks 8h', 'Ks 6h'], 'As 6h', 'Td');
  TO.settle(m);
  assert.deepEqual(r.dealer, cards('As 6h'));
  assert.deepEqual(r.result, ['win', 'lose']);
  // The dealer goes bust: everyone still in wins, but a bust hand has lost already.
  m = TO.newMatch(2);
  r = fixed(m, ['2s 3h', 'Ks 6h'], 'Ts 6h', 'Kd Qd');
  TO.act(m, 1, 'hit');
  TO.settle(m);
  assert.equal(TO.total(r.dealer), 26);
  assert.deepEqual(r.result, ['win', 'bust']);
  // The dealer has 21 with two cards: a player's two-card 21 gets the bet back, and a 21 with three cards is equal too.
  m = TO.newMatch(3);
  r = fixed(m, ['As Kh', '7s 7h', 'Ks Qh'], 'Ad Kd', '7d');
  TO.act(m, 1, 'hit');
  TO.settle(m);
  assert.deepEqual(r.result, ['push', 'push', 'lose']);
  assert.deepEqual(m.chips, [100, 100, 90]);
});

test('twenty-one: a player who cannot pay the bet is lent chips, and the loan counts at the end', () => {
  const m = TO.newMatch(2);
  m.chips = [5, 40];
  TO.deal(m, seeded(3));
  assert.deepEqual(m.chips, [95, 30]);
  assert.deepEqual(m.loans, [1, 0]);
  assert.deepEqual(TO.net(m), [-5, 30]);
});

test('twenty-one: a whole game of random play; the chips always add up and no card is there twice', () => {
  const rnd = seeded(11), n = 8, m = TO.newMatch(n);
  for (let hand = 1; hand <= TO.HANDS; hand++) {
    assert.equal(TO.deal(m, rnd), true);
    const r = m.round, before = TO.net(m);
    assert.equal(m.hand, hand);
    for (let guard = 0; r.state.includes('play') && guard < 500; guard++) {
      const who = Math.floor(rnd() * n), was = r.state[who];
      assert.equal(TO.act(m, who, rnd() < 0.6 ? 'hit' : 'stand') !== null, was === 'play', 'only a player who is still playing may move');
      if (hand === 3 && guard > 6) break; // the clock runs out on this hand: the rest stand
    }
    assert.ok(TO.settle(m));
    const all = [...r.cards.flat(), ...r.dealer, ...r.pack];
    assert.equal(all.length, 52);
    assert.equal(new Set(all).size, 52);
    assert.ok(TO.total(r.dealer) >= TO.DEALER_STANDS);
    assert.ok(TO.total(r.dealer.slice(0, -1)) < TO.DEALER_STANDS || r.dealer.length === 2, 'the dealer stopped at the first 17 or more');
    r.cards.forEach((hand2, i) => {
      assert.equal(TO.total(hand2) > 21, r.state[i] === 'bust');
      assert.equal(r.result[i] === 'bust', r.state[i] === 'bust');
      assert.ok([-10, 0, 10, 15].includes(r.gain[i]));
      assert.equal(TO.net(m)[i], before[i] + TO.BET + r.gain[i], 'the bet comes back with the winnings');
    });
  }
  assert.equal(m.over, true);
  assert.equal(TO.deal(m, rnd), false, 'seven hands and no more');
  assert.equal(rankBy(TO.net(m).map((chips, i) => [i, chips])).flat().length, n, 'everyone is in the ranking');
});

// ---------- Rock Paper Scissors ----------

test('rock paper scissors: which hand beats which', () => {
  const [ROCK, PAPER, SCISSORS] = [0, 1, 2];
  assert.deepEqual(RPS.HANDS, ['Rock', 'Paper', 'Scissors']);
  assert.ok(RPS.beats(ROCK, SCISSORS) && RPS.beats(SCISSORS, PAPER) && RPS.beats(PAPER, ROCK));
  assert.ok(!RPS.beats(SCISSORS, ROCK) && !RPS.beats(PAPER, SCISSORS) && !RPS.beats(ROCK, PAPER));
  for (const hand of [ROCK, PAPER, SCISSORS]) assert.equal(RPS.beats(hand, hand), false);
});

test('rock paper scissors: a pick can change until the round is shown, and wrong input is refused', () => {
  const s = RPS.newGame(3);
  assert.equal(RPS.pick(s, 0, 1), false, 'no round is on');
  assert.equal(RPS.reveal(s), null);
  assert.equal(RPS.begin(s), true);
  assert.equal(RPS.begin(s), false, 'the round is on already');
  for (const bad of [undefined, null, 3, -1, '0', 1.5, NaN, [1], {}]) assert.equal(RPS.pick(s, 0, bad), false, `a pick of ${JSON.stringify(bad)}`);
  for (const who of [-1, 3, '1', 0.5, null, undefined]) assert.equal(RPS.pick(s, who, 0), false, `player ${who}`);
  assert.equal(RPS.pick(s, 0, 0), true);
  assert.equal(RPS.pick(s, 0, 2), true, 'a change of mind');
  assert.deepEqual(s.picks, [2, null, null]);
  assert.ok(RPS.reveal(s));
  assert.equal(RPS.pick(s, 1, 0), false, 'too late');
});

test('rock paper scissors: a point for every player you beat; no pick scores nothing and loses to nobody', () => {
  const s = RPS.newGame(5, 2);
  RPS.begin(s);
  [0, 0, 1, 2].forEach((hand, who) => RPS.pick(s, who, hand)); // rock, rock, paper, scissors; the fifth does not pick
  const res = RPS.reveal(s);
  assert.deepEqual(res.picks, [0, 0, 1, 2, null]);
  assert.deepEqual(res.won, [1, 1, 2, 1, 0]);
  assert.deepEqual(res.lost, [1, 1, 1, 2, 0]);
  assert.deepEqual(res.counts, [2, 1, 1]);
  assert.equal(RPS.countText(res.counts), '2 rocks, 1 paper, 1 scissors');
  assert.equal(RPS.countText([5, 2, 1]), '5 rocks, 2 papers, 1 scissors');
  assert.equal(RPS.countText([1, 0, 3]), '1 rock, 3 scissors');
  assert.equal(RPS.countText([0, 0, 0]), '');
  assert.deepEqual(s.scores, [1, 1, 2, 1, 0]);
  assert.equal(s.over, false);
  // Everyone picks the same hand: nobody beats anybody.
  RPS.begin(s);
  for (let who = 0; who < 5; who++) RPS.pick(s, who, 1);
  assert.deepEqual(RPS.reveal(s).won, [0, 0, 0, 0, 0]);
  assert.equal(s.over, true, 'two rounds were asked for');
  assert.equal(RPS.begin(s), false);
});

test('rock paper scissors: a whole game of random picks for sixteen players', () => {
  const rnd = seeded(21), n = 16, s = RPS.newGame(n);
  let points = 0;
  for (let round = 1; round <= RPS.ROUNDS; round++) {
    assert.equal(RPS.begin(s), true);
    assert.equal(s.round, round);
    for (let k = 0; k < 40; k++) assert.equal(RPS.pick(s, Math.floor(rnd() * n), Math.floor(rnd() * 3)), true); // some change their pick, some never pick
    const res = RPS.reveal(s);
    assert.equal(sum(res.won), sum(res.lost), 'every win is somebody\'s loss');
    assert.equal(sum(res.counts), res.picks.filter((p) => p != null).length);
    res.picks.forEach((p, i) => { if (p != null) assert.equal(res.won[i], res.counts[(p + 2) % 3], 'a point for each player with the hand yours beats'); });
    points += sum(res.won);
  }
  assert.equal(s.over, true);
  assert.equal(RPS.begin(s), false, 'seven rounds and no more');
  assert.equal(sum(s.scores), points);
  assert.equal(rankBy(s.scores.map((score, i) => [i, score])).flat().length, n, 'everyone is in the ranking');
});
