// Rule tests for Mole Patch, Reflex, Word Scramble and Raja Mantri Chor Sipahi. Run with: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as MP from '../games/mole-patch/rules.js';
import * as RX from '../games/reflex/rules.js';
import * as WS from '../games/word-scramble/rules.js';
import * as RM from '../games/raja-mantri/rules.js';

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const sum = (map) => [...map.values()].reduce((a, b) => a + b, 0);
const everyoneOnce = (ranking, ids) => assert.deepEqual(ranking.flat().sort(), [...ids].sort());

// ---------- Mole Patch ----------

test('mole patch: the plan has one hedgehog in every five pops, no hole twice running, and pops get shorter', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const pops = MP.plan(seeded(seed));
    assert.equal(pops.length, 25);
    assert.equal(pops[0].hog, false, 'the first pop is a mole');
    for (let b = 0; b < 25; b += 5) assert.equal(pops.slice(b, b + 5).filter((p) => p.hog).length, 1);
    pops.forEach((p, i) => {
      assert.ok(Number.isInteger(p.hole) && p.hole >= 0 && p.hole <= 8);
      assert.ok(p.wait >= 600 && p.wait <= 1600);
      if (i) { assert.notEqual(p.hole, pops[i - 1].hole); assert.ok(p.stay < pops[i - 1].stay); }
    });
    assert.equal(pops[0].stay, 1400);
    assert.equal(pops[24].stay, 800);
    const quick = MP.plan(seeded(seed), MP.QUICK_TUNE);
    assert.equal(quick.length, 6);
    assert.equal(quick.filter((p) => p.hog).length, 1);
    assert.ok(quick.every((p) => p.wait >= 300 && p.wait <= 600));
  }
});

// Play up to the next pop of the wanted kind and return the time.
function untilPop(s, now, hog) {
  for (; !s.over; now += 10) if (MP.tick(s, now) === 'pop' && MP.current(s).hog === hog) return now;
  throw new Error('no such pop left');
}

test('mole patch: the first tap on the mole scores, a late one is forgiven, a wrong one costs a point and locks', () => {
  const s = MP.newGame(['a', 'b', 'c'], 0, seeded(4));
  assert.equal(MP.tick(s, 100), null, 'nothing pops during the lead');
  assert.equal(MP.tap(s, 'a', 0, 100), 'miss', 'no mole is up yet');
  assert.equal(s.pts.get('a'), 0, 'points never go below 0');
  assert.equal(MP.tap(s, 'a', 1, 400), null, 'the pad is locked for 0.6 seconds');
  let now = untilPop(s, 700, false);
  const hole = MP.current(s).hole, other = (hole + 1) % 9;
  for (const bad of [-1, 9, 1.5, '3', null, undefined]) assert.equal(MP.tap(s, 'a', bad, now), null);
  assert.equal(MP.tap(s, 'zed', hole, now), null, 'not a player');
  assert.equal(MP.tap(s, 'a', hole, now + 200), 'hit');
  assert.equal(s.pts.get('a'), 1);
  assert.equal(s.up, false, 'the mole goes down at once');
  assert.deepEqual([s.gone.hole, s.gone.by], [hole, 'a']);
  assert.equal(MP.tap(s, 'b', hole, now + 450), 'late', 'someone else took it a moment ago');
  assert.equal(s.pts.get('b'), 0);
  assert.equal(MP.tap(s, 'b', hole, now + 501), 'miss', 'more than 0.3 seconds late');
  assert.equal(MP.tap(s, 'c', other, now + 300), 'miss');
  assert.equal(MP.tap(s, 'c', other, now + 800), null, 'still locked');
  assert.equal(MP.tap(s, 'c', other, now + 901), 'miss', 'the lock is over');
  assert.equal(s.pts.get('c'), 0);

  now = untilPop(s, now + 901, false); // a mole nobody taps goes down by itself after its time
  const stay = MP.current(s).stay;
  assert.equal(MP.tick(s, now + stay - 1), null);
  assert.equal(MP.tick(s, now + stay), 'gone');
  assert.equal(s.gone.by, null);
});

test('mole patch: the hedgehog costs the first to tap it 2 points and then goes down', () => {
  const s = MP.newGame(['a', 'b'], 0, seeded(9));
  s.pts.set('a', 3);
  s.pts.set('b', 1);
  const now = untilPop(s, 0, true), hole = MP.current(s).hole;
  assert.equal(MP.tap(s, 'a', hole, now + 100), 'hog');
  assert.equal(s.pts.get('a'), 1);
  assert.equal(s.up, false);
  assert.equal(MP.tap(s, 'b', hole, now + 200), 'late');
  const t = untilPop(s, now + 200, true);
  assert.equal(MP.tap(s, 'b', MP.current(s).hole, t), 'hog');
  assert.equal(s.pts.get('b'), 0, 'not below 0');
});

test('mole patch: a whole game of random taps ends after 25 pops with a score for everyone', () => {
  for (const tune of [MP.TUNE, MP.QUICK_TUNE]) {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], rnd = seeded(17);
    const s = MP.newGame(ids, 0, rnd, tune);
    let now = 0, pops = 0;
    for (; !s.over && now < 200000; now += 16) {
      if (MP.tick(s, now) === 'pop') pops++;
      if (rnd() < 0.2) {
        const id = ids[Math.floor(rnd() * ids.length)];
        const hole = MP.current(s) && rnd() < 0.5 ? MP.current(s).hole : Math.floor(rnd() * 9);
        MP.tap(s, id, hole, now);
      }
    }
    assert.ok(s.over, 'the game ends');
    assert.equal(pops, tune.pops);
    assert.ok(now < tune.lead + tune.pops * (tune.wait[1] + tune.stay[0]) + 100, 'in good time');
    assert.equal(MP.tick(s, now + 5000), null);
    assert.equal(MP.tap(s, 'a', 0, now + 5000), null, 'no taps after the end');
    assert.deepEqual([...s.pts.keys()], ids);
    assert.ok([...s.pts.values()].every((n) => Number.isInteger(n) && n >= 0));
    assert.ok(sum(s.pts) > 0);
  }
});

// ---------- Reflex ----------

test('reflex: taps are ranked by their time, no tap comes next, and a false start is last and scores nothing', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'], s = RX.newGame(ids, 0);
  assert.equal(RX.tap(s, 'a', 100), null, 'no round yet');
  assert.equal(RX.tick(s, 2999, ids, () => 0.5), null);
  assert.equal(RX.tick(s, 3000, ids, () => 0.5), 'wait');
  assert.equal(s.at, 3000 + 4000, 'half way between 2 and 6 seconds');
  assert.equal(RX.tap(s, 'e', 3500), 'early');
  assert.equal(RX.tap(s, 'e', 3600), null, 'locked for the round');
  assert.equal(RX.tap(s, 'zed', 3600), null, 'not a player');
  assert.equal(RX.tick(s, 6999, ids), null);
  assert.equal(RX.tick(s, 7003, ids), 'go');
  assert.equal(s.signalAt, 7003, 'timed from the moment the signal goes up');
  assert.equal(RX.tap(s, 'e', 7100), null, 'still locked after the signal');
  assert.equal(RX.tap(s, 'b', 7234), 'tap');
  assert.equal(RX.tap(s, 'a', 7300.4), 'tap');
  assert.equal(RX.tap(s, 'c', 7300), 'tap');
  assert.equal(RX.tap(s, 'b', 7400), null, 'the first tap counts');
  assert.deepEqual([...s.taps], [['b', 231], ['a', 297], ['c', 297]]);
  assert.equal(RX.tick(s, 9000, ids), null, 'still waiting for d');
  assert.equal(RX.tick(s, 10003, ids), 'show', '3 seconds after the signal');
  assert.deepEqual(s.order, [['b'], ['a', 'c'], ['d'], ['e']]);
  assert.deepEqual(ids.map((id) => s.totals.get(id)), [4, 5, 4, 2, 0]);
  assert.deepEqual(ids.map((id) => s.gains.get(id)), [4, 5, 4, 2, 0]);
  assert.deepEqual(ids.map((id) => RX.placeOf(s, id)), [2, 1, 2, 4, 5]);
  assert.equal(RX.tap(s, 'd', 10100), null, 'too late');
  assert.equal(RX.tick(s, 13002, ids), null);
  assert.equal(RX.tick(s, 13003, ids), 'wait');
  assert.equal(s.round, 2);
  assert.equal(s.taps.size + s.early.size, 0);
});

test('reflex: a round ends when everyone present has tapped, and never waits for a player who is away', () => {
  const ids = ['a', 'b', 'c'], here = ['a', 'b'], s = RX.newGame(ids, 0);
  RX.tick(s, 3000, here, () => 0);
  RX.tick(s, 5000, here);
  assert.equal(s.phase, 'go');
  RX.tap(s, 'a', 5200);
  assert.equal(RX.tick(s, 5201, here), null);
  RX.tap(s, 'b', 5300);
  assert.equal(RX.tick(s, 5301, here), 'show');
  assert.deepEqual(s.order, [['a'], ['b'], ['c']]);

  RX.tick(s, 8301, here, () => 0); // the next round: both tap too soon, so no signal is needed
  assert.equal(s.phase, 'wait');
  RX.tap(s, 'a', 8400);
  assert.equal(RX.tick(s, 8401, here), null);
  RX.tap(s, 'b', 8500);
  assert.equal(RX.tick(s, 8501, here), 'show');
  assert.deepEqual(s.order, [['c'], ['a', 'b']], 'no tap ranks before a false start');
  assert.deepEqual(ids.map((id) => s.gains.get(id)), [0, 0, 3]);
  assert.deepEqual(ids.map((id) => s.totals.get(id)), [3, 2, 4]);
});

test('reflex: a whole game of random taps plays its rounds and ends with points for everyone', () => {
  for (const tune of [RX.TUNE, RX.QUICK_TUNE]) {
    const ids = Array.from({ length: 16 }, (_, i) => `p${i}`), rnd = seeded(23);
    const s = RX.newGame(ids, 0, tune);
    const seen = [];
    let now = 0;
    for (; s.phase !== 'over' && now < 200000; now += 16) {
      const what = RX.tick(s, now, ids.filter((_, i) => i % 5), rnd); // every fifth player is away
      if (what) seen.push(what);
      if (what === 'wait') assert.ok(s.at - now >= tune.wait[0] && s.at - now <= tune.wait[1]);
      if (what === 'show') {
        everyoneOnce(s.order, ids);
        for (const id of ids) assert.ok(s.early.has(id) ? s.gains.get(id) === 0 : s.gains.get(id) >= 1, 'a false start scores nothing, anyone else at least 1');
      }
      for (const id of ids) if (rnd() < 0.004) RX.tap(s, id, now);
    }
    assert.equal(s.phase, 'over');
    assert.equal(seen.filter((x) => x === 'show').length, tune.rounds);
    assert.equal(seen.at(-1), 'over');
    assert.deepEqual([...s.totals.keys()], ids);
    assert.ok([...s.totals.values()].every((n) => Number.isInteger(n) && n >= 0 && n <= 16 * tune.rounds));
    assert.ok(sum(s.totals) > 0);
    assert.equal(RX.tick(s, now + 9000, ids, rnd), null);
    assert.equal(RX.tap(s, 'p1', now + 9000), null);
  }
});

// ---------- Word Scramble ----------

test('word scramble: the list has 1000 different words of 5 to 8 letters, and no two share their letters', () => {
  const words = json('../games/word-scramble/words/general.json');
  assert.ok(words.length >= 1000, `only ${words.length} words`);
  for (const w of words) assert.ok(WS.validWord(w), String(w));
  assert.equal(new Set(words).size, words.length, 'a word is there twice');
  const byLetters = new Map();
  for (const w of words) byLetters.set(WS.lettersOf(w), [...(byLetters.get(WS.lettersOf(w)) ?? []), w]);
  assert.deepEqual([...byLetters.values()].filter((group) => group.length > 1), [], 'words that share their letters');
  for (const bad of ['Tiger', 'tig', 'ice cream', 'caterpillar', 'zèbre', '', 7, null]) assert.equal(WS.validWord(bad), false);
});

test('word scramble: mixed-up letters are the same letters and never the word; a guess must be the word itself', () => {
  const rnd = seeded(5);
  for (const w of json('../games/word-scramble/words/general.json')) {
    const mixed = WS.scramble(w, rnd);
    assert.notEqual(mixed, w);
    assert.equal(WS.lettersOf(mixed), WS.lettersOf(w));
  }
  assert.notEqual(WS.scramble('banana', () => 0.999), 'banana', 'a shuffle that changes nothing is not used');
  assert.equal(WS.judge('  Banana ', 'banana'), true);
  assert.equal(WS.judge('BANANA', 'banana'), true);
  assert.equal(WS.judge('silent', 'listen'), false, 'the same letters, another word');
  assert.equal(WS.judge('ban ana', 'banana'), false);
  assert.equal(WS.judge('bananas', 'banana'), false);
  for (const bad of ['', '   ', null, undefined, 7, ['banana'], `${' '.repeat(60)}banana`]) assert.equal(WS.judge(bad, 'banana'), false);
  const picked = WS.pickWords(['tiger', 'tiger', 'Zebra', 'cat', 'camel', 'sheep', 5], 8, rnd);
  assert.deepEqual([...picked].sort(), ['camel', 'sheep', 'tiger'], 'no word twice, and only words that fit');
});

test('word scramble: the first to get it scores most, a hint comes after 12 seconds, and the word ends by itself', () => {
  const ids = ['a', 'b', 'c', 'd'], s = WS.newGame(ids, ['tiger', 'camel', 'sheep', 'mouse', 'whale', 'shark', 'eagle', 'goose', 'puppy'], 0, seeded(2));
  assert.equal(s.words.length, 8);
  assert.equal(new Set(s.words).size, 8, 'a game never uses a word twice');
  assert.equal(WS.guess(s, 'a', s.words[0]), null, 'no word is up yet');
  assert.equal(WS.tick(s, 2999), null);
  assert.equal(WS.tick(s, 3000), 'ask');
  const word = s.words[0];
  assert.equal(WS.guess(s, 'b', 'wrong'), 'wrong');
  assert.ok(s.wrong.has('b'));
  assert.equal(WS.guess(s, 'b', ` ${word.toUpperCase()} `), 'right');
  assert.ok(!s.wrong.has('b'));
  assert.equal(WS.guess(s, 'b', word), null, 'already has it');
  assert.equal(WS.guess(s, 'zed', word), null, 'not a player');
  for (const bad of [null, 7, '', '  ', { g: word }]) assert.equal(WS.guess(s, 'a', bad), null);
  assert.equal(WS.guess(s, 'a', s.mixed[0]), 'wrong', 'the mixed-up letters are not the word');
  assert.equal(WS.tick(s, 14999), null);
  assert.equal(WS.tick(s, 15000), 'hint');
  assert.equal(WS.tick(s, 15100), null, 'the hint comes once');
  assert.equal(WS.guess(s, 'd', word), 'right');
  assert.equal(WS.tick(s, 27999), null);
  assert.equal(WS.tick(s, 28000), 'show', '25 seconds after the word came up');
  assert.deepEqual(s.got, ['b', 'd']);
  assert.deepEqual(ids.map((id) => s.totals.get(id)), [0, 4, 0, 3], 'those who never got it score nothing');
  assert.equal(WS.guess(s, 'a', word), null, 'too late');
  assert.equal(WS.tick(s, 31000), 'ask');

  for (const id of ['a', 'b', 'c']) WS.guess(s, id, s.words[1]); // d is away: the word does not wait for d
  assert.equal(WS.tick(s, 31100, ['a', 'b', 'c']), 'show');
  assert.deepEqual(ids.map((id) => s.totals.get(id)), [4, 7, 2, 3]);
});

test('word scramble: a whole game of random guesses plays every word and ends', () => {
  const list = json('../games/word-scramble/words/general.json');
  for (const tune of [WS.TUNE, WS.QUICK_TUNE]) {
    const ids = Array.from({ length: 16 }, (_, i) => `p${i}`), rnd = seeded(31);
    const s = WS.newGame(ids, list, 0, rnd, tune);
    let now = 0, asked = 0;
    for (; s.phase !== 'over' && now < 400000; now += 100) {
      const what = WS.tick(s, now, ids.filter((_, i) => i % 4)); // every fourth player is away
      if (what === 'ask') {
        asked++;
        assert.notEqual(s.mixed[s.n], s.words[s.n]);
      }
      if (s.phase !== 'ask') continue;
      for (const id of ids) if (rnd() < 0.01) WS.guess(s, id, rnd() < 0.4 ? s.words[s.n] : 'banjo');
    }
    assert.equal(s.phase, 'over');
    assert.equal(asked, tune.words);
    assert.ok(now <= tune.lead + tune.words * (tune.ms + tune.show) + 200, 'the clock alone ends each word');
    assert.deepEqual([...s.totals.keys()], ids);
    assert.ok(sum(s.totals) > 0 && [...s.totals.values()].every((n) => Number.isInteger(n) && n >= 0 && n <= 16 * tune.words));
  }
  const quiet = WS.newGame(['a', 'b'], list, 0, seeded(3), WS.QUICK_TUNE); // nobody types anything: the test page's random presses cannot
  let now = 0;
  for (; quiet.phase !== 'over' && now < 60000; now += 100) WS.tick(quiet, now);
  assert.equal(quiet.phase, 'over');
  assert.ok(now <= 500 + 2 * 6200 + 200);
});

// ---------- Raja Mantri Chor Sipahi ----------

test('raja mantri: four different chits are dealt, and only the Mantri may name one of the two hidden players', () => {
  const ids = ['a', 'b', 'c', 'd'];
  for (let seed = 1; seed <= 30; seed++) {
    const s = RM.newGame(ids, 0, seeded(seed));
    assert.deepEqual([...s.roles.values()].sort(), ['chor', 'mantri', 'raja', 'sipahi']);
    const [raja, mantri, sipahi, chor] = ['raja', 'mantri', 'sipahi', 'chor'].map((role) => RM.holder(s, role));
    assert.deepEqual(RM.suspects(s), ids.filter((id) => id === sipahi || id === chor), 'in seat order, whatever the chits');
    for (const id of [raja, sipahi, chor, 'zed']) assert.equal(RM.guess(s, id, chor, 100), false, 'not the Mantri');
    for (const bad of [raja, mantri, 'zed', null, undefined, 3, {}]) assert.equal(RM.guess(s, mantri, bad, 100), false);
    assert.equal(s.phase, 'guess');
    assert.equal(RM.guess(s, mantri, chor, 100), true);
    assert.equal(RM.guess(s, mantri, sipahi, 200), false, 'one guess a round');
    assert.equal(s.phase, 'show');
  }
});

test('raja mantri: a right guess pays every chit its worth; a wrong one or none gives the Mantri\'s 800 to the Chor', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const pay = (s) => ['raja', 'mantri', 'sipahi', 'chor'].map((role) => s.gains.get(RM.holder(s, role)));

  const right = RM.newGame(ids, 0, seeded(1));
  RM.guess(right, RM.holder(right, 'mantri'), RM.holder(right, 'chor'), 5000);
  assert.equal(right.right, true);
  assert.deepEqual(pay(right), [1000, 800, 500, 0]);

  const wrong = RM.newGame(ids, 0, seeded(2));
  RM.guess(wrong, RM.holder(wrong, 'mantri'), RM.holder(wrong, 'sipahi'), 5000);
  assert.equal(wrong.right, false);
  assert.deepEqual(pay(wrong), [1000, 0, 500, 800]);
  assert.equal(wrong.at, 5000 + 4000, 'the chits stay open for 4 seconds');

  const late = RM.newGame(ids, 0, seeded(3)); // the Mantri is away, or too slow
  assert.equal(RM.tick(late, 19999), null);
  assert.equal(RM.tick(late, 20000), 'show');
  assert.deepEqual([late.pick, late.right], [null, false]);
  assert.deepEqual(pay(late), [1000, 0, 500, 800]);
  assert.equal(sum(late.totals), 2300);
  assert.equal(RM.tick(late, 23999), null);
  assert.equal(RM.tick(late, 24000, seeded(4)), 'guess');
  assert.equal(late.round, 2);
  assert.equal(late.pick, null);
});

test('raja mantri: a whole game of random guesses plays six rounds and the totals add up', () => {
  for (const tune of [RM.TUNE, RM.QUICK_TUNE]) {
    const ids = ['a', 'b', 'c', 'd'], rnd = seeded(41);
    const s = RM.newGame(ids, 0, rnd, tune);
    let now = 0, shows = 0;
    for (; s.phase !== 'over' && now < 400000; now += 100) {
      if (RM.tick(s, now, rnd) === 'show') shows++;
      if (s.phase === 'guess' && rnd() < 0.02 && RM.guess(s, ids[Math.floor(rnd() * 4)], ids[Math.floor(rnd() * 4)], now)) shows++;
    }
    assert.equal(s.phase, 'over');
    assert.equal(s.round, tune.rounds);
    assert.equal(shows, tune.rounds);
    assert.equal(sum(s.totals), 2300 * tune.rounds, 'every round pays out 2300 in all');
    assert.deepEqual([...s.totals.keys()], ids);
    assert.equal(RM.tick(s, now + 9000, rnd), null);
    assert.equal(RM.guess(s, RM.holder(s, 'mantri'), RM.holder(s, 'chor'), now + 9000), false);
  }
});

test('reflex: a tap less than a tenth of a second behind the signal was a guess, so it is a false start', () => {
  const s = RX.newGame(['a', 'b'], 0);
  RX.tick(s, 3000, ['a', 'b'], () => 0); // the wait begins and lasts 2 seconds
  assert.equal(RX.tick(s, 5000, ['a', 'b']), 'go');
  assert.equal(RX.tap(s, 'a', 5000 + RX.FLOOR - 1), 'early');
  assert.equal(RX.tap(s, 'b', 5000 + RX.FLOOR), 'tap');
  assert.ok(s.early.has('a') && s.taps.get('b') === RX.FLOOR);
});
