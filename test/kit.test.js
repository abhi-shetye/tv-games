import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCode, cleanCode } from '../kit/net.js';
import * as R from '../kit/room.js';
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

test('rate limit: more than 80 messages in one second are dropped', () => {
  const room = R.createRoom('BCDF');
  const a = R.join(room, hello(1), 0).seat;
  let ok = 0;
  for (let i = 0; i < 200; i++) if (R.heard(a, 5000)) ok++;
  assert.equal(ok, 80);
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
