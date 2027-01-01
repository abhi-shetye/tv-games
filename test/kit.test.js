import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCode, cleanCode, joinRoom } from '../kit/net.js';
import * as R from '../kit/room.js';
import { FACES } from '../kit/pieces.js';
import { contrast } from './audit.js';

const hello = (n, extra = {}) => ({ secret: `secret-phone-${n}`, name: `P${n}`, ...extra });

test('room codes: four letters, no vowels, and typed codes are tidied', () => {
  for (let i = 0; i < 200; i++) assert.match(makeCode(), /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
  assert.equal(cleanCode(' bc-df '), 'BCDF');
  assert.equal(cleanCode('BCD'), null);
  assert.equal(cleanCode('BEAD'), null); // vowels are never in a code
  assert.equal(cleanCode(null), null);
});

test('names from phones are cleaned and capped', () => {
  assert.equal(R.cleanName('  Asha \n  K  '), 'Asha K');
  assert.equal(R.cleanName('x'.repeat(40)).length, 16);
  assert.equal(R.cleanName('<img src=x onerror=1>'), '<img src=x onerr'); // kept as text; the pages never use innerHTML
  assert.equal(R.cleanName(42), '42');
  assert.equal(R.cleanName({}), '[object Object]');
});

test('join: first phone is host, pieces are unique, bad hellos are refused, 17th is told the room is full', () => {
  const room = R.createRoom('BCDF');
  assert.equal(R.join(room, null, 0).error, 'bad');
  assert.equal(R.join(room, { secret: 'short' }, 0).error, 'bad');
  assert.equal(R.join(room, { secret: 12345678 }, 0).error, 'bad');
  const a = R.join(room, hello(1, { token: 5 }), 0).seat;
  const b = R.join(room, hello(2, { token: 5 }), 0).seat; // wants a taken piece
  assert.equal(room.hostId, a.id);
  assert.equal(a.token, 5);
  assert.notEqual(b.token, 5);
  for (let n = 3; n <= 16; n++) assert.ok(R.join(room, hello(n), 0).seat);
  assert.equal(new Set(room.seats.map((s) => s.token)).size, 16);
  assert.equal(R.join(room, hello(17), 0).error, 'full');
  assert.equal(R.join(room, { secret: 'secret-phone-18', name: '' }, 0).error, 'full');
});

test('rejoin: the same secret gets its seat, points and piece back', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1), 0).seat;
  a.points = 5;
  a.away = true;
  const again = R.join(room, hello(1, { name: 'Renamed' }), 9000);
  assert.equal(again.isNew, false);
  assert.equal(again.seat, a);
  assert.equal(a.points, 5);
  assert.equal(a.away, false);
  assert.equal(a.name, 'Renamed');
  assert.equal(room.seats.length, 1);
});

test('TV reload: seats, host and tally come back, everyone away until their phone returns', () => {
  const room = R.createRoom('BCDF');
  R.join(room, hello(1), 0);
  const b = R.join(room, hello(2), 0).seat;
  b.points = 4;
  room.hostId = b.id;
  const saved = JSON.parse(JSON.stringify(R.snapshot(room)));
  saved.seats.push({ id: 'p9', secret: 'x', name: 'bad secret', token: 3 }, { id: 'p2', secret: 'secret-phone-9', name: 'same id', token: 4 });

  const after = R.createRoom('BCDF');
  R.restore(after, saved, 100000);
  assert.deepEqual(after.seats.map((s) => [s.id, s.name, s.points, s.away]), [['p1', 'P1', 0, true], ['p2', 'P2', 4, true]]);
  assert.equal(after.hostId, 'p2');
  R.sweep(after, 100000);
  assert.equal(after.hostId, 'p2'); // the host keeps the role while their phone reconnects
  const back = R.join(after, hello(2), 100500);
  assert.equal(back.isNew, false);
  assert.equal(back.seat.points, 4);
  assert.equal(R.join(after, hello(3), 100500).seat.id, 'p3'); // new ids do not collide with restored ones
  R.restore(R.createRoom('BCDF'), null, 0); // nothing saved: no error
});

test('the view sent to phones never carries a secret', () => {
  const room = R.createRoom('BCDF');
  R.join(room, hello(1), 0);
  assert.ok(!JSON.stringify(R.view(room, 'p1')).includes('secret'));
  assert.equal(R.view(room, 'p1').opts, null, 'no game yet: no switches');
  room.opts = { ff: true };
  assert.deepEqual(R.view(room, 'p1').opts, { ff: true }, 'the host\'s switches for the game go to every phone, for "Play again"');
});

test('stage: a TV that draws slowly gets a canvas with fewer pixels; a good TV and a page that stood still do not', async () => {
  const waiting = [];
  Object.assign(globalThis, { window: { devicePixelRatio: 2 }, requestAnimationFrame: (cb) => waiting.push(cb), cancelAnimationFrame() {} });
  const { loop, fit } = await import('../kit/stage.js');
  const canvas = { clientWidth: 100, clientHeight: 50, width: 0, height: 0 };
  const stop = loop(() => {}, () => {});
  let now = performance.now();
  const run = (ms, gap) => { for (const end = now + ms; now < end;) { now += gap; waiting.pop()(now); } };
  run(5000, 1000 / 60);
  assert.deepEqual(fit(canvas), [150, 75], '60 frames a second: the full 1.5');
  run(20000, 5000);
  assert.deepEqual(fit(canvas), [150, 75], 'a hidden tab is not a slow TV');
  run(2500, 40);
  assert.deepEqual(fit(canvas), [125, 63], '25 frames a second for two seconds: one step softer');
  run(20000, 40);
  assert.deepEqual(fit(canvas), [100, 50], 'and never under one canvas pixel for one CSS pixel');
  stop();
});

test('setMe: a piece someone else holds cannot be taken', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1, { token: 0 }), 0).seat;
  const b = R.join(room, hello(2, { token: 1 }), 0).seat;
  R.setMe(room, b.id, { token: 0, name: '   ' });
  assert.equal(b.token, 1);
  assert.equal(b.name, 'P2'); // an empty name keeps the old one
  R.setMe(room, b.id, { token: 9, name: 'Bea' });
  assert.equal(b.token, 9);
  assert.equal(b.name, 'Bea');
  R.setMe(room, a.id, { token: 99 });
  assert.equal(a.token, 0);
});

test('sweep: silent phones go away; the host role passes only after the grace time', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1), 0).seat;
  const b = R.join(room, hello(2), 0).seat;
  R.heard(b, 7000);
  assert.equal(R.sweep(room, 7000), true);
  assert.equal(a.away, true);
  assert.equal(room.hostId, a.id); // a blip does not cost the host their role
  R.heard(b, 21000);
  R.sweep(room, 21000);
  assert.equal(room.hostId, b.id);
  R.heard(a, 22000);
  R.sweep(room, 22000);
  assert.equal(a.away, false);
  assert.equal(room.hostId, b.id); // and it is not handed back by itself
});

test('give: the host role goes to a seat that is here, never to one that is away or unknown', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1), 0).seat;
  const b = R.join(room, hello(2), 0).seat;
  assert.equal(R.give(room, b.id), true);
  assert.equal(room.hostId, b.id);
  a.away = true;
  assert.equal(R.give(room, a.id), false);
  assert.equal(R.give(room, 'p9'), false);
  assert.equal(room.hostId, b.id);
});

test('faces: only a face from the list is taken, it survives a TV reload, and \'\' goes back to the initial', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1, { face: FACES[3] }), 0).seat;
  const b = R.join(room, hello(2, { face: '<b>' }), 0).seat;
  assert.equal(a.face, FACES[3]);
  assert.equal(b.face, '');
  R.setMe(room, b.id, { face: FACES[0] });
  R.setMe(room, b.id, { face: 'not a face' });
  R.setMe(room, b.id, { face: 7 });
  assert.equal(b.face, FACES[0]); // two players may wear the same face; a bad one changes nothing
  assert.equal(R.view(room, a.id).seats[1].face, FACES[0]);
  const back = R.createRoom('BCDF');
  R.restore(back, { ...JSON.parse(JSON.stringify(R.snapshot(room))), seats: [...R.snapshot(room).seats.slice(0, 1), { ...R.snapshot(room).seats[1], face: 'x' }] }, 0);
  assert.deepEqual(back.seats.map((s) => s.face), [FACES[3], '']);
  R.setMe(room, a.id, { face: '' });
  assert.equal(a.face, '');
});

test('clearPoints: everyone is back at 0, and it says when there was nothing to clear', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1), 0).seat;
  const b = R.join(room, hello(2), 0).seat;
  assert.equal(R.clearPoints(room), false);
  R.award(room, [[a.id], [b.id]]);
  assert.equal(R.clearPoints(room), true);
  assert.deepEqual(room.seats.map((s) => s.points), [0, 0]);
});

test('tidyStats: a game\'s facts become columns of short text, three at most, with a gap for a player without one', () => {
  assert.equal(R.tidyStats(undefined, ['p1']), null);
  assert.equal(R.tidyStats({ p1: {} }, ['p1']), null);
  assert.deepEqual(R.tidyStats({ p1: { Points: 3.14159, Right: '8 of 10', A: 1, B: 2 }, p9: { Points: 1 } }, ['p1', 'p2']), {
    cols: ['Points', 'Right', 'A'], rows: { p1: ['3.1', '8 of 10', '1'], p2: ['', '', ''] },
  });
  assert.equal(R.tidyStats({ p1: { Note: 'x'.repeat(40) } }, ['p1']).rows.p1[0].length, 16);
});

test('rate limit: more than 150 messages in one second are dropped', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1), 0).seat;
  let ok = 0;
  for (let i = 0; i < 300; i++) if (R.heard(a, 5000)) ok++;
  assert.equal(ok, 150);
  assert.equal(R.heard(a, 6000), true);
});

test('who plays: earliest joiners who are here and not sitting out, up to the maximum', () => {
  const room = R.createRoom('BCDF');
  for (let n = 1; n <= 5; n++) R.join(room, hello(n), 0);
  room.seats[0].sitOut = true;
  room.seats[1].away = true;
  assert.deepEqual(R.pickPlayers(room, { max: 2 }), ['p3', 'p4']);
  assert.deepEqual(R.pickPlayers(room, { max: 8 }), ['p3', 'p4', 'p5']);
});

test('award and remove: 3, 2, 1 for the top three groups; removing the host passes the role', () => {
  const room = R.createRoom('BCDF');
  for (let n = 1; n <= 5; n++) R.join(room, hello(n), 0);
  R.award(room, [['p1'], ['p2', 'p3'], ['p4'], ['p5'], ['ghost']]);
  assert.deepEqual(room.seats.map((s) => s.points), [3, 2, 2, 1, 0]);
  assert.equal(R.remove(room, 'p1'), true);
  assert.equal(room.hostId, 'p2');
  assert.equal(R.remove(room, 'p1'), false);
});

test('audit: the contrast sum matches known pairs', () => {
  assert.equal(contrast([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(contrast([246, 239, 221], [35, 92, 69]).toFixed(2), '6.81'); // cream text on the lightest felt
  assert.ok(contrast([85, 85, 85], [35, 32, 28]) < 4.5); // a grey that is too dim on the dark scheme
});

test('a phone that cannot join says which step failed', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  const peers = []; // stand-ins for PeerJS: the test fires the events the real one would
  const emitter = () => ({ h: {}, on(name, fn) { this.h[name] = fn; }, close() {}, send() {}, destroy() {} });
  globalThis.Peer = function () {
    const peer = Object.assign(emitter(), { conns: [], connect() { this.conns.push(emitter()); return this.conns.at(-1); } });
    peers.push(peer);
    return peer;
  };
  t.after(() => { delete globalThis.Peer; });

  const silent = joinRoom('BCDF', {}); // the join service never answers
  t.mock.timers.tick(12000);
  assert.equal(silent.state, 'offline');
  silent.leave();

  const s = joinRoom('BCDF', {});
  const peer = peers.at(-1);
  peer.h.open(); // the join service answers and the TV is asked, but no link opens
  t.mock.timers.tick(12000);
  assert.equal(s.state, 'blocked');

  t.mock.timers.tick(500); // the next dial gets through
  const conn = peer.conns.at(-1);
  conn.open = true;
  conn.h.open();
  assert.equal(s.state, 'open');
  conn.h.close(); // a link that was open says "reconnecting" first, then the reason
  assert.equal(s.state, 'retrying');
  t.mock.timers.tick(500);
  peer.h.error({ type: 'peer-unavailable' });
  assert.equal(s.state, 'missing');
  peer.h.error({ type: 'network' });
  assert.equal(s.state, 'offline');
  peer.h.error({ type: 'browser-incompatible' });
  assert.equal(s.state, 'unsupported');
  s.leave();
});

test('pickPlayers: a two-player game works its way round the room, and counts seats only allowed numbers', () => {
  const room = R.createRoom('BCDF');
  for (let n = 1; n <= 3; n++) R.join(room, hello(n), 0);
  const pairs = [];
  for (let run = 1; run <= 6; run++) {
    const ids = R.pickPlayers(room, { max: 2 });
    room.run = run;
    R.seated(room, ids);
    pairs.push(ids.join(''));
  }
  assert.deepEqual(pairs, ['p1p2', 'p1p3', 'p2p3', 'p1p2', 'p1p3', 'p2p3']); // everyone meets everyone
  assert.equal(R.pickPlayers(room, { max: 4, counts: [2, 4] }).length, 2); // three are here: two play
  R.join(room, hello(4), 0);
  assert.equal(R.pickPlayers(room, { max: 4, counts: [2, 4] }).length, 4);
});

// ---------- teams and the open floor ----------

test('teams: a new seat joins the smaller team, a phone may switch, and the choice is saved', async () => {
  const room = R.createRoom('BCDF');
  for (let n = 1; n <= 5; n++) R.join(room, hello(n), 0);
  assert.deepEqual(room.seats.map((s) => s.team), [0, 1, 0, 1, 0]);
  assert.ok(R.setMe(room, 'p2', { team: 0 }));
  R.setMe(room, 'p3', { team: 7 }); // not a team: nothing changes
  R.setMe(room, 'p4', { team: '1' });
  assert.deepEqual(room.seats.map((s) => s.team), [0, 0, 0, 1, 0]);
  assert.deepEqual(R.view(room, 'p1').seats.map((s) => s.team), [0, 0, 0, 1, 0]);
  const again = R.createRoom('BCDF');
  R.restore(again, JSON.parse(JSON.stringify(R.snapshot(room))), 0);
  assert.deepEqual(again.seats.map((s) => s.team), [0, 0, 0, 1, 0]);
});

test('teams: sides are what the players chose unless a side is empty; the smaller side gets an edge', async () => {
  const T = await import('../kit/teams.js');
  assert.deepEqual(T.fairSides([1, 0, 0, 0]), [1, 0, 0, 0]);
  assert.deepEqual(T.fairSides([0, 0, 0, 0, 0]), [0, 1, 0, 1, 0]);
  assert.deepEqual(T.fairSides([1, 1]), [0, 1]);
  assert.deepEqual(T.fairSides([undefined, 1, 'x']), [0, 1, 0]);
  assert.deepEqual(T.membersOf([1, 0, 0, 1], 1), [0, 3]);
  assert.equal(T.edgeOf([0, 1, 0, 1], 0), 1);
  assert.equal(T.edgeOf([0, 0, 0, 1], 0), 1);
  assert.ok(Math.abs(T.edgeOf([0, 0, 0, 1], 1) - 1.2) < 1e-9);
  assert.equal(T.edgeOf([0, 0, 0, 0, 0, 0, 1], 1), 1.3);
  assert.deepEqual(T.teamOrder(['a', 'b', 'c'], [0, 1, 0], [2, 5]), [['b'], ['a', 'c']]);
  assert.deepEqual(T.teamOrder(['a', 'b', 'c'], [0, 1, 0], [3, 3]), [['a', 'b', 'c']]);
  assert.deepEqual(T.matesOf([{ name: 'A' }, { name: 'B' }, { name: 'C' }], [0, 1, 0], 0), ['C']);
  assert.equal(T.teamLine(1, ['Asha', 'Ben']), 'You are in the Red team with Asha and Ben.');
  assert.equal(T.teamLine(0), 'You are in the Cream team.');
});

test('field: a body follows its stick, stays on the floor, and is pushed out of walls and other bodies', async () => {
  const F = await import('../kit/field.js');
  const a = F.body(1, 1, 0.5);
  assert.equal(F.steer(a, 'x', 0), false);
  assert.ok(F.steer(a, 3, 4)); // past full tilt: full tilt
  assert.ok(Math.abs(Math.hypot(a.sx, a.sy) - 1) < 1e-9);
  F.steer(a, 1, 0);
  for (let k = 0; k < 120; k++) { F.walk(a, 1 / 60, 2); F.keepIn(a, 0, 0, 4, 2); }
  assert.ok(Math.abs(a.x - 3.5) < 1e-9 && a.vx === 0, 'the wall stops it');
  const b = F.body(3.8, 1, 0.5);
  assert.ok(F.touching(a, b) && F.apart(a, b));
  assert.ok(Math.abs(F.gap(a, b)) < 1e-9, 'moved apart, half each');
  assert.equal(F.apart(a, b), false);
  const c = F.body(1.2, 1, 0.5);
  assert.ok(F.outOf(c, [1.5, 0, 2, 2]));
  assert.ok(Math.abs(c.x - 1) < 1e-9);
  const d = F.body(1.6, 1, 0.5); // its middle is inside the wall: out by the nearest side
  assert.ok(F.outOf(d, [1.5, 0, 2, 2]));
  assert.ok(Math.abs(d.x - 1) < 1e-9);
  assert.equal(F.outOf(F.body(0.5, 1, 0.5), [1.5, 0, 2, 2]), false);
});
