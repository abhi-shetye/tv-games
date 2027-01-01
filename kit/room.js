// The room as the TV knows it: who sits where, who is host, who plays next, tonight's tally.
// Pure logic with no DOM and no network, so Node can test it (test/kit.test.js).
// Everything a phone sends is untrusted; the checks for names, pieces, faces and ids live here.
import { FACES } from './pieces.js';

// ponytail: 16 seats = one unique piece each (8 colours x 2 shapes); a bigger room needs more pieces.
export const MAX_SEATS = 16;
export const AWAY_MS = 6000;
export const HOST_GRACE_MS = 20000;
const RATE = 150; // messages a second from one phone; a stick sends 60

export function cleanName(text) {
  const tidy = String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  return [...tidy].slice(0, 16).join('').trim();
}

const isSecret = (s) => typeof s === 'string' && /^[\w-]{8,64}$/.test(s);
const isPiece = (n) => Number.isInteger(n) && n >= 0 && n < MAX_SEATS;
const isFace = (f) => f === '' || FACES.includes(f); // '' is the player's initial
const isTeam = (t) => t === 0 || t === 1; // see kit/teams.js

export function createRoom(code) {
  return { code, seats: [], hostId: null, phase: 'lobby', gameId: null, run: 0, playing: [], teams: false, sides: null, opts: null, results: null, stats: null, took: 0, muted: false, nextId: 1 };
}

export const seatOf = (room, id) => room.seats.find((s) => s.id === id);

// The TV saves this after every change, so a reload keeps the seats, the host and tonight's tally.
export function snapshot(room) {
  return {
    code: room.code, hostId: room.hostId, muted: room.muted,
    seats: room.seats.map(({ id, secret, name, token, face, team, points, sitOut }) => ({ id, secret, name, token, face, team, points, sitOut })),
  };
}

// After a TV reload: everyone is back in their seat but "away" until their phone reconnects.
export function restore(room, saved, now) {
  for (const s of Array.isArray(saved?.seats) ? saved.seats.slice(0, MAX_SEATS) : []) {
    if (!isSecret(s?.secret) || !/^p\d+$/.test(s.id) || !isPiece(s.token)) continue;
    if (room.seats.some((o) => o.id === s.id || o.secret === s.secret || o.token === s.token)) continue;
    room.seats.push({
      id: s.id, secret: s.secret, name: cleanName(s.name) || 'Player', token: s.token, face: isFace(s.face) ? s.face : '', team: isTeam(s.team) ? s.team : 0,
      points: Number.isInteger(s.points) ? s.points : 0, sitOut: !!s.sitOut, last: 0, played: 0,
      away: true, seen: now - AWAY_MS - 1, rtt: null, tick: 0, n: 0,
    });
  }
  room.nextId = Math.max(0, ...room.seats.map((s) => Number(s.id.slice(1)))) + 1;
  room.hostId = seatOf(room, saved?.hostId) ? saved.hostId : room.seats[0]?.id ?? null;
  room.muted = !!saved?.muted;
}

function freePiece(room, want) {
  const taken = new Set(room.seats.map((s) => s.token));
  if (isPiece(want) && !taken.has(want)) return want;
  for (let n = 0; n < MAX_SEATS; n++) if (!taken.has(n)) return n;
  return 0;
}

// A phone says hello. `secret` is the phone's private key and never leaves the TV;
// everyone else knows the seat by its public `id`. A known secret gets its old seat back.
export function join(room, hello, now) {
  if (!hello || !isSecret(hello.secret)) return { error: 'bad' };
  let seat = room.seats.find((s) => s.secret === hello.secret);
  const isNew = !seat;
  if (isNew) {
    if (room.seats.length >= MAX_SEATS) return { error: 'full' };
    seat = { id: `p${room.nextId++}`, secret: hello.secret, name: '', token: freePiece(room, hello.token), face: isFace(hello.face) ? hello.face : '', team: smallerTeam(room), points: 0, sitOut: false, last: 0, played: 0, away: false, seen: now, rtt: null, tick: 0, n: 0 };
    room.seats.push(seat);
  }
  seat.name = cleanName(hello.name) || seat.name || `Player ${seat.id.slice(1)}`;
  seat.away = false;
  seat.seen = now;
  if (!seatOf(room, room.hostId)) room.hostId = seat.id;
  return { seat, isNew };
}

// A new seat joins the team with fewer players, so the teams are even until someone picks.
const smallerTeam = (room) => (room.seats.filter((s) => s.team === 1).length < room.seats.filter((s) => s.team !== 1).length ? 1 : 0);

export function setMe(room, id, msg) {
  const seat = seatOf(room, id);
  if (!seat || !msg) return false;
  if (typeof msg.name === 'string') seat.name = cleanName(msg.name) || seat.name;
  if (isPiece(msg.token) && !room.seats.some((s) => s !== seat && s.token === msg.token)) seat.token = msg.token;
  if (isFace(msg.face)) seat.face = msg.face;
  if (isTeam(msg.team)) seat.team = msg.team;
  return true;
}

// One message arrived from this seat. Returns false when the phone is over the rate limit.
export function heard(seat, now) {
  seat.seen = now;
  const tick = Math.floor(now / 1000);
  if (tick !== seat.tick) { seat.tick = tick; seat.n = 0; }
  return ++seat.n <= RATE;
}

// Call every second. Marks silent phones as away and passes the host role on if the host is gone.
export function sweep(room, now) {
  let changed = false;
  for (const seat of room.seats) {
    const away = now - seat.seen > AWAY_MS;
    if (away !== seat.away) { seat.away = away; changed = true; }
  }
  const host = seatOf(room, room.hostId);
  if (!host || (host.away && now - host.seen > HOST_GRACE_MS)) {
    const next = room.seats.find((s) => !s.away);
    const id = next ? next.id : host ? host.id : null;
    if (id !== room.hostId) { room.hostId = id; changed = true; }
  }
  return changed;
}

// The host hands the role on, only to a phone that is here: an away seat could not use it, and sweep()
// would pass it on to someone the host did not choose.
export function give(room, id) {
  const seat = seatOf(room, id);
  if (!seat || seat.away) return false;
  room.hostId = seat.id;
  return true;
}

export function remove(room, id) {
  const i = room.seats.findIndex((s) => s.id === id);
  if (i < 0) return false;
  room.seats.splice(i, 1);
  room.playing = room.playing.filter((p) => p !== id);
  if (room.hostId === id) room.hostId = (room.seats.find((s) => !s.away) || room.seats[0])?.id ?? null;
  return true;
}

// Who plays the next game, in seat order. When more are here than the game seats, those who have waited
// longest go first, then those who have played least: a two-player game works its way round the room.
export function pickPlayers(room, game) {
  const here = room.seats.filter((s) => !s.away && !s.sitOut);
  const n = game.counts ? Math.max(0, ...game.counts.filter((c) => c <= here.length)) : Math.min(game.max, here.length);
  const picked = new Set([...here].sort((a, b) => a.last - b.last || a.played - b.played).slice(0, n));
  return here.filter((s) => picked.has(s)).map((s) => s.id);
}

// These seats start game number room.run: note it, for the next pickPlayers.
export function seated(room, ids) {
  for (const id of ids) { const s = seatOf(room, id); if (s) { s.last = room.run; s.played++; } }
}

// ranking: groups of seat ids, best first, e.g. [['p1'], ['p2', 'p3']]. The top three groups score 3, 2, 1.
export function award(room, ranking) {
  ranking.slice(0, 3).forEach((group, place) => {
    for (const id of group) { const seat = seatOf(room, id); if (seat) seat.points += 3 - place; }
  });
}

// The host clears tonight's scores: everyone is back at 0. False when there was nothing to clear.
export function clearPoints(room) {
  if (!room.seats.some((s) => s.points)) return false;
  for (const s of room.seats) s.points = 0;
  return true;
}

// A game's stats, as the screens draw them: { cols: ['Points', 'Right'], rows: { p1: ['12', '8 of 10'] } }, or null.
// stats comes from the game as { [id]: { Points: 12, Right: '8 of 10' } }: at most three facts, short text.
export function tidyStats(stats, ids) {
  const of = (id) => (stats && typeof stats[id] === 'object' && stats[id]) || {};
  const cols = [...new Set(ids.flatMap((id) => Object.keys(of(id))))].slice(0, 3);
  const say = (v) => (typeof v === 'number' ? String(Math.round(v * 10) / 10) : [...String(v ?? '')].slice(0, 16).join(''));
  return cols.length ? { cols, rows: Object.fromEntries(ids.map((id) => [id, cols.map((c) => say(of(id)[c]))])) } : null;
}

// What a phone is told about the room. No secrets in here.
export function view(room, you) {
  return {
    t: 'room', code: room.code, you, host: room.hostId, phase: room.phase, game: room.gameId, run: room.run,
    playing: room.playing, teams: room.teams, sides: room.sides, opts: room.opts, results: room.results, stats: room.stats, took: room.took, muted: room.muted,
    seats: room.seats.map(({ id, name, token, face, team, points, sitOut, away }) => ({ id, name, token, face, team, points, sitOut, away })),
  };
}
