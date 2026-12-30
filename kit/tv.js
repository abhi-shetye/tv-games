// The board page on the TV: opens the room, seats the phones, shows the lobby, runs the game.
/* global qrcode */
import { hostRoom, makeCode, cleanCode, VERSION, freshen } from './net.js';
import * as R from './room.js';
import { h, token, places } from './pieces.js';
import { sound } from './sound.js';
import { GAMES, KINDS } from '../games/index.js';

const $ = (id) => document.getElementById(id);
const STORE = 'tvg.room';
const dir = new URL('.', location.href);
const address = (dir.host + dir.pathname).replace(/\/$/, '');
const links = new Map(); // seat id -> link to that phone

let room, online = false, game = null, inputFn = null, starting = false, drawn = '', drawnCode = '', newer = 0;

// ---------- the room ----------

// The room is saved in this browser for up to 6 hours, so a reload keeps the code, the seats and the tally.
function loadSaved() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    return s && Date.now() - s.at < 6 * 3600e3 && cleanCode(s.code) === s.code ? s : null;
  } catch { return null; }
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ ...R.snapshot(room), at: Date.now() })); } catch { /* private mode */ }
}

// After a reload the broker needs a moment to release the old code, so the same code is retried a few times.
function open(code, retries, saved) {
  room = R.createRoom(code);
  if (saved) R.restore(room, saved, Date.now());
  online = false;
  hostRoom(code, {
    open() { online = true; save(); render(); },
    link: accept,
    down() { online = false; render(); },
    taken() {
      if (retries > 0) setTimeout(() => open(code, retries - 1, saved), 1500);
      else open(makeCode(), 0, null);
    },
  });
  render();
}

function accept(link) {
  let seat = null;
  const noHello = setTimeout(() => { if (!seat) link.close(); }, 10000);

  link.onmessage = (msg) => {
    const now = Date.now();
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    if (!seat) {
      if (msg.t !== 'hello') return;
      // An older phone gets no seat. It fetches the new files and comes back; a phone from before this check
      // shows "Reload the page and try again".
      const v = Number.isInteger(msg.v) ? msg.v : 0;
      if (v < VERSION) {
        link.send({ t: 'bye', why: 'old', v: VERSION });
        setTimeout(() => link.close(), 500);
        return;
      }
      if (v > VERSION) { newer = v; update(); }
      const res = R.join(room, msg, now);
      if (res.error) {
        link.send({ t: 'bye', why: res.error });
        setTimeout(() => link.close(), 500);
        return;
      }
      seat = res.seat;
      clearTimeout(noHello);
      const old = links.get(seat.id);
      links.set(seat.id, link);
      if (old && old !== link) old.close();
      if (res.isNew) { sound.play('join'); $('say').textContent = `${seat.name} joined.`; }
      pushRoom();
      return;
    }
    if (links.get(seat.id) !== link) return; // replaced by a newer link, or the seat was removed
    if (!R.heard(seat, now)) return; // over the rate limit
    if (seat.away) { seat.away = false; pushRoom(); }
    handle(seat, msg);
  };

  link.onclose = () => {
    if (!seat || links.get(seat.id) !== link) return;
    links.delete(seat.id);
    seat.seen = Math.min(seat.seen, Date.now() - R.AWAY_MS - 1); // away at once; the host grace time still applies
    if (R.sweep(room, Date.now())) pushRoom();
  };
}

function handle(seat, msg) {
  switch (msg.t) {
    case 'ping':
      if (Number.isFinite(msg.rtt)) { seat.rtt = Math.max(0, Math.min(9999, Math.round(msg.rtt))); showLag(seat); }
      links.get(seat.id)?.send({ t: 'pong', ts: msg.ts });
      break;
    case 'me':
      if (R.setMe(room, seat.id, msg)) pushRoom();
      break;
    case 'leave':
      if (room.phase !== 'playing') dropSeat(seat.id, null);
      break;
    case 'host':
      if (seat.id === room.hostId) hostCmd(msg);
      break;
    case 'ready': // the phone has the game screen up: send it its full view
      if (game && room.playing.includes(seat.id)) game.sync?.(seat.id);
      break;
    case 'in': // game input; each game checks its own inputs
      if (game && room.phase === 'playing' && room.playing.includes(seat.id)) {
        try { inputFn?.(seat.id, msg.d); } catch (err) { console.error(err); }
      }
      break;
  }
}

function hostCmd(msg) {
  const target = R.seatOf(room, msg.id);
  switch (msg.cmd) {
    case 'start': startGame(msg.game); break;
    case 'quit': if (room.phase !== 'lobby') toLobby(); break;
    case 'skip': // turn games offer skip(), for a player who has wandered off
      if (room.phase === 'playing') { try { game?.skip?.(); } catch (err) { console.error(err); } }
      break;
    case 'give': if (target) { room.hostId = target.id; pushRoom(); } break;
    case 'sit': if (target) { target.sitOut = !!msg.on; pushRoom(); } break;
    case 'remove': if (target && room.phase !== 'playing') dropSeat(target.id, 'removed'); break;
    case 'mute': room.muted = !!msg.on; sound.muted = room.muted; pushRoom(); break;
  }
}

// A phone runs a newer copy than this page: get it too, but never in the middle of a game.
async function update() {
  if (newer <= VERSION || room.phase === 'playing') return;
  if (!await freshen()) $('say').textContent = 'This TV runs an older copy of TV Games than a phone. Close this page and open it again.';
}

function dropSeat(id, why) {
  const link = links.get(id);
  links.delete(id);
  if (link) {
    if (why) link.send({ t: 'bye', why });
    setTimeout(() => link.close(), 500);
  }
  R.remove(room, id);
  pushRoom();
}

function pushRoom() {
  for (const [id, link] of links) link.send(R.view(room, id));
  if (online) save();
  render();
}

// ---------- games ----------

async function startGame(gameId) {
  const info = GAMES.find((g) => g.id === gameId);
  if (!info || starting || room.phase === 'playing') return;
  const ids = R.pickPlayers(room, info);
  if (ids.length < info.min) return;
  starting = true;
  try {
    const mod = await import(`../games/${info.id}/tv.js`);
    Object.assign(room, { phase: 'playing', gameId: info.id, run: room.run + 1, playing: ids, results: null });
    R.seated(room, ids);
    $('game').replaceChildren();
    render();
    game = mod.default({
      root: $('game'),
      players: ids.map((id) => {
        const s = R.seatOf(room, id);
        return { id, name: s.name, token: s.token, get away() { return s.away; } };
      }),
      sound,
      send(id, msg) { if (ids.includes(id)) links.get(id)?.send({ t: 'game', d: msg }); },
      broadcast(msg) { for (const id of ids) links.get(id)?.send({ t: 'game', d: msg }); },
      onInput(fn) { inputFn = fn; },
      end: finish,
    }) || {};
    sound.play('start');
    pushRoom();
  } catch (err) {
    console.error(err);
    halt();
    Object.assign(room, { phase: 'lobby', gameId: null, playing: [] });
    pushRoom();
  } finally {
    starting = false;
  }
}

function halt() {
  try { game?.stop?.(); } catch (err) { console.error(err); }
  game = null;
  inputFn = null;
  $('game').replaceChildren();
}

// A game calls ctx.end(ranking) with groups of player ids, best first.
function finish(ranking) {
  if (room.phase !== 'playing') return;
  const groups = (Array.isArray(ranking) ? ranking : [])
    .map((g) => [].concat(g).filter((id) => room.playing.includes(id)))
    .filter((g) => g.length);
  halt();
  R.award(room, groups);
  room.phase = 'results';
  room.results = groups;
  sound.play('win');
  pushRoom();
  update();
}

function toLobby() {
  halt();
  Object.assign(room, { phase: 'lobby', gameId: null, playing: [], results: null });
  pushRoom();
  update();
}

// ---------- drawing the page ----------

function qrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n + 4} ${n + 4}`);
  svg.setAttribute('class', 'qr');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'QR code that opens the join page on a phone');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', '#1c1a16');
  svg.append(path);
  return svg;
}

const lagText = (seat) => (seat.rtt == null || seat.away ? '' : `${seat.rtt} ms`);
function showLag(seat) {
  const el = document.querySelector(`[data-lag="${seat.id}"]`);
  if (el) el.textContent = lagText(seat);
}

// "3 points" as two parts, so a crowded results screen can show the number alone (the word stays for screen readers).
const seatRow = (place, s, n, sign = '') => h('li', {},
  h('span', { class: 'place', text: place }), token(s.token, s.name),
  h('span', { class: 'name', text: s.name }),
  h('span', { class: 'tag' }, n == null ? '' : [`${sign}${n}`, h('span', { class: 'unit', text: n === 1 ? ' point' : ' points' })]));

function render() {
  const key = JSON.stringify([online, sound.on, R.view(room, null)]);
  if (key === drawn) return;
  drawn = key;
  const host = R.seatOf(room, room.hostId);

  $('net').textContent = online ? (sound.on ? (room.muted ? 'Sound muted by the host' : 'Sound on') : '') : 'Connecting to the join service. Phones cannot join yet.';
  $('net').className = online ? 'net' : 'net bad';
  $('sound').hidden = sound.on;
  $('where').hidden = room.phase === 'lobby';
  $('where').replaceChildren('Join the next game at ', address, ' with code ', h('strong', { text: room.code }));
  $('lobby').hidden = room.phase !== 'lobby';
  $('game').hidden = room.phase !== 'playing';
  $('results').hidden = room.phase !== 'results';
  if (room.phase === 'lobby') renderLobby(host);
  if (room.phase === 'results') renderResults(host);
}

function renderLobby(host) {
  if (drawnCode !== room.code) {
    drawnCode = room.code;
    $('qr').replaceChildren(qrSvg(`${dir.href}play.html#${room.code}`));
    $('addr').textContent = address;
    $('code').textContent = room.code;
  }
  // More than 6 at the table: seats become small chips. fitLobby() takes the player counts off the shelf when room is short.
  const n = room.seats.length;
  $('lobby').className = 'tv-lobby' + (n > 6 ? ' chips' : '');
  $('count').textContent = n ? `${n} of ${R.MAX_SEATS}` : '';
  $('seats').replaceChildren(...room.seats.map((s) => h('li', { class: s.away ? 'away' : null },
    token(s.token, s.name),
    h('span', { class: 'name', text: s.name }),
    h('span', { class: 'tag', text: [s.id === room.hostId && 'Host', s.away && 'Away', s.sitOut && 'Sitting out'].filter(Boolean).join(' · ') }),
    h('span', { class: 'lag', 'data-lag': s.id, text: lagText(s) }))));
  $('status').textContent = host
    ? `${host.name} is the host and picks the game on their phone.`
    : 'Nobody yet. The first phone to join is the host.';
  // One shelf for each kind of game, the boxes standing on it spine out. The host's phone has the whole list.
  $('shelf').replaceChildren(...KINDS.map(([kind, label]) => h('li', {},
    h('h3', { class: 'tag', text: label }),
    h('ul', { class: 'spines' }, GAMES.filter((g) => g.kind === kind).map((g) => h('li', {},
      h('span', { class: 'name', text: g.name }),
      h('span', { class: 'n', text: g.min === g.max ? ` ${g.min}` : ` ${g.min} to ${g.max}` })))))));
  fitLobby();
}

// The boxes lose their player counts with more than 8 at the table, or sooner when the lobby would not fit the TV screen.
function fitLobby() {
  const lobby = $('lobby');
  if (!room || lobby.hidden) return;
  lobby.classList.toggle('tight', room.seats.length > 8);
  if (matchMedia('(min-width: 900px)').matches && document.documentElement.scrollHeight > innerHeight) lobby.classList.add('tight');
}
addEventListener('resize', fitLobby);
document.fonts?.ready.then(fitLobby); // the real typefaces set the real heights

function renderResults(host) {
  const info = GAMES.find((g) => g.id === room.gameId);
  const ranked = (room.results || []).flatMap((group, i) => group.map((id) => [i, R.seatOf(room, id)])).filter(([, s]) => s);
  const tally = [...room.seats].sort((a, b) => b.points - a.points);
  $('results').className = 'tv-results' + (tally.length > 6 ? ' many' : ''); // seven tall rows do not fit a 720p screen
  $('results').replaceChildren(
    h('section', {},
      h('h2', { text: `${info ? info.name : 'Game'}: results` }),
      h('ol', { class: 'ranking' }, ranked.map(([i, s]) => seatRow(places(i), s, i < 3 ? 3 - i : null, '+')))),
    h('section', {},
      h('h2', { text: "Tonight's tally" }),
      h('ol', { class: 'tally' }, tally.map((s) => seatRow(String(1 + tally.filter((o) => o.points > s.points).length), s, s.points)))),
    h('p', { class: 'status', role: 'status', text: host ? `${host.name} picks what is next.` : '' }));
}

// ---------- start ----------

$('sound').addEventListener('click', () => sound.unlock().then(() => { sound.play('join'); render(); }));
setInterval(() => { if (R.sweep(room, Date.now())) pushRoom(); }, 1000);
const saved = loadSaved();
open(saved ? saved.code : makeCode(), saved ? 6 : 0, saved);
