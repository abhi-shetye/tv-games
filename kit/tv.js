// The board page on the TV: opens the room, seats the phones, shows the lobby, runs the game.
/* global qrcode */
import { hostRoom, makeCode, cleanCode, VERSION, freshen } from './net.js';
import * as R from './room.js';
import { h, token, places, patch, wear, timeText, namesText } from './pieces.js';
import { sound } from './sound.js';
import { fairSides, winnerSide, SHORT, TEAMS } from './teams.js';
import { GAMES, KINDS } from '../games/index.js';
import { thumb } from '../games/thumbs.js';

const $ = (id) => document.getElementById(id);
const STORE = 'tvg.room';
const dir = new URL('.', location.href);
const address = (dir.host + dir.pathname).replace(/\/$/, '');
const links = new Map(); // seat id -> link to that phone

let room, online = false, game = null, inputFn = null, starting = false, drawn = '', drawnCode = '', newer = 0, bay = 0, part = 0, began = 0;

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
  let seat = null, last = 0;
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
    if (msg.n != null) { // the state of a stick: one that comes in after a newer one is dropped
      if (!(msg.n > last)) return;
      last = msg.n;
    }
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
    case 'start': startGame(msg.game, msg.teams === true, msg.opts); break;
    case 'quit': if (room.phase !== 'lobby') toLobby(); break;
    case 'skip': // turn games offer skip(), for a player who has wandered off
      if (room.phase === 'playing') { try { game?.skip?.(); } catch (err) { console.error(err); } }
      break;
    case 'give': if (R.give(room, msg.id)) pushRoom(); break;
    case 'sit': if (target) { target.sitOut = !!msg.on; pushRoom(); } break;
    case 'remove': if (target && room.phase !== 'playing') dropSeat(target.id, 'removed'); break;
    case 'mute': room.muted = !!msg.on; sound.muted = room.muted; pushRoom(); break;
    case 'clear': // the host's phone asks twice before it sends this
      if (room.phase !== 'playing' && R.clearPoints(room)) { $('say').textContent = "Tonight's scores are cleared."; pushRoom(); }
      break;
    case 'shelf': showBay(BAYS.findIndex(([, kinds]) => kinds.includes(msg.kind)), true); break; // the TV shows the kind the host is looking at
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

// asTeams: the host chose "Play in teams" for a game that can be played both ways (teams: 'either' in games/index.js).
// A game that is always a team game has teams: true. In teams, the game gets ctx.sides (see kit/teams.js).
// asked: the switches the host ticked for this game (switches in games/index.js). The game gets one true or false
// for each of its switches as ctx.opts, whatever the phone sent.
async function startGame(gameId, asTeams, asked) {
  const info = GAMES.find((g) => g.id === gameId);
  if (!info || starting || room.phase === 'playing') return;
  const ids = R.pickPlayers(room, info);
  if (ids.length < info.min) return;
  const teams = info.teams === true || (info.teams === 'either' && asTeams);
  const sides = teams ? fairSides(ids.map((id) => R.seatOf(room, id).team)) : null;
  const opts = Object.fromEntries((info.switches ?? []).map((sw) => [sw.id, asked?.[sw.id] === true]));
  starting = true;
  try {
    const mod = await import(`../games/${info.id}/tv.js`);
    Object.assign(room, { phase: 'playing', gameId: info.id, run: room.run + 1, playing: ids, teams, sides: sides && Object.fromEntries(ids.map((id, i) => [id, sides[i]])), opts, results: null, stats: null, took: 0 }); // sides stay for the results
    R.seated(room, ids);
    began = Date.now();
    $('game').replaceChildren();
    render();
    game = mod.default({
      root: $('game'),
      players: ids.map((id) => {
        const s = R.seatOf(room, id);
        return { id, name: s.name, token: s.token, get away() { return s.away; } };
      }),
      sides,
      opts,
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
    Object.assign(room, { phase: 'lobby', gameId: null, playing: [], teams: false, sides: null });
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

// A game calls ctx.end(ranking, stats). ranking: groups of player ids, best first. stats, if the game has any:
// what each player did, for the results screen (see statsFor in kit/rules.js).
function finish(ranking, stats) {
  if (room.phase !== 'playing') return;
  const groups = (Array.isArray(ranking) ? ranking : [])
    .map((g) => [].concat(g).filter((id) => room.playing.includes(id)))
    .filter((g) => g.length);
  halt();
  R.award(room, groups);
  room.phase = 'results';
  room.results = groups;
  room.stats = R.tidyStats(stats, room.playing);
  room.took = Math.round((Date.now() - began) / 1000);
  sound.play('win');
  pushRoom();
  update();
}

function toLobby() {
  halt();
  Object.assign(room, { phase: 'lobby', gameId: null, playing: [], teams: false, sides: null, results: null, stats: null, took: 0 });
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

function render() {
  const key = JSON.stringify([online, sound.on, bay, part, R.view(room, null)]);
  if (key === drawn) return;
  drawn = key;
  wear(room.seats); // every piece drawn from here on shows the face its player chose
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
  // More than 6 at the table: seats become small chips. fitLobby() then makes the lids on the shelf as big as the room left.
  const n = room.seats.length;
  $('lobby').className = 'tv-lobby' + (n > 6 ? ' chips' : '');
  $('count').textContent = n ? `${n} of ${R.MAX_SEATS}` : '';
  // Tonight's scores live here and nowhere else: once a game has given points, the table is the score board,
  // best first, and each seat says its place and its points.
  const scored = room.seats.some((s) => s.points);
  const seats = scored ? [...room.seats].sort((a, b) => b.points - a.points) : room.seats;
  $('table-t').textContent = scored ? "Tonight's scores" : 'At the table';
  $('seats').classList.toggle('scored', scored);
  $('seats').replaceChildren(...seats.map((s) => h('li', { class: s.away ? 'away' : null },
    token(s.token, s.name),
    h('span', { class: 'name', text: s.name }),
    scored && h('span', { class: 'pts' }, h('span', { class: 'place', text: places(new Set(room.seats.filter((o) => o.points > s.points).map((o) => o.points)).size) }), // equal points share a place, as in a game's results
      h('span', { class: 'n', text: ` ${s.points}` }), s.points === 1 ? ' point' : ' points'),
    h('span', { class: 'sub' }, // one line under the name, so a seat is short and the shelf below has the room
      h('span', { class: 'tag', text: [SHORT[s.team], s.id === room.hostId && 'Host', s.away && 'Away', s.sitOut && 'Sitting out'].filter(Boolean).join(' · ') }), // the team first: it is what a team game goes by
      h('span', { class: 'lag', 'data-lag': s.id, text: lagText(s) })))));
  $('status').textContent = host
    ? `${host.name} is the host and picks the game on their phone.`
    : 'Nobody yet. The first phone to join is the host.';
  // The shelf: the lids of one bay, each with the game's picture, its name and its players. A game the table is
  // too small for is dull and says how many it needs. The plank under the lids is the row of tabs that turns the bay.
  const here = room.seats.filter((s) => !s.away && !s.sitOut).length;
  const all = lidsOf(bay), parts = partsOf(bay), per = Math.ceil(all.length / parts);
  patch($('bays'), `${bay}.${part}`, () => BAYS.map(([label, kinds], i) => h('button', {
    type: 'button', role: 'tab', id: `bay-${i}`, 'data-f': `bay-${i}`, 'aria-selected': String(i === bay), 'aria-controls': 'bay',
    tabindex: i === bay ? '0' : '-1', onclick: () => showBay(i, true),
  }, label, h('span', { class: 'n', text: ` ${inKind(kinds)} games${i === bay && parts > 1 ? `, part ${part + 1} of ${parts}` : ''}` }))));
  $('bay').setAttribute('aria-labelledby', `bay-${bay}`);
  patch($('lids'), JSON.stringify([bay, part, here]), () => all.slice(part * per, (part + 1) * per).map((g) => {
    const short = here >= 2 && here < g.min; // with nobody in yet, nothing is marked
    const pairs = g.counts?.length > 2; // a game for pairs takes every even number
    const range = g.min === g.max ? `${g.min}` : g.counts && !pairs ? g.counts.join(' or ') : `${g.min}\u2013${g.max}`;
    return h('li', { class: short ? 'short' : null }, thumb(g),
      h('span', { class: 'name', text: g.name }),
      h('span', { class: 'n', text: short ? `Needs ${g.min} players` : `${range} players${pairs ? ', in pairs' : ''}` }));
  }));
  fitLobby();
}

// The shelf shows one bay at a time, so a lid can be big. A kind with fewer than four games (Party has two) shares
// the smallest bay, so the bays stay about as full as each other. The bays turn by themselves until someone picks
// one, here or on the host's phone; they never turn for a viewer who asked for less motion.
const inKind = (kinds) => GAMES.filter((g) => kinds.includes(g.kind)).length;
const BAYS = KINDS.filter(([kind]) => inKind([kind]) >= 4).map(([kind, label]) => [label, [kind]]);
for (const [kind, label] of KINDS.filter(([k]) => inKind([k]) < 4)) {
  const small = BAYS.reduce((a, b) => (inKind(b[1]) < inKind(a[1]) ? b : a), BAYS[0]);
  if (!small) BAYS.push([label, [kind]]);
  else { small[0] += ` and ${label.toLowerCase()}`; small[1].push(kind); }
}
// A bay with more than 14 lids (two rows of seven, the most that read well from a sofa) is shown in parts of equal
// size, which follow each other like the bays do. Picking the bay that is showing turns to its next part.
const lidsOf = (i) => BAYS[i][1].flatMap((kind) => GAMES.filter((g) => g.kind === kind));
const partsOf = (i) => Math.ceil(lidsOf(i).length / 14);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let turning = !calm;
function showBay(i, byHand) {
  if (!BAYS[i]) return;
  if (byHand) turning = false;
  part = byHand && i === bay ? (part + 1) % partsOf(i) : 0;
  bay = i;
  render();
}
setInterval(() => { // not while the keyboard is on the tabs: the bay under a reader's hand stays
  if (calm || room?.phase !== 'lobby' || $('bays').contains(document.activeElement)) return;
  if (part + 1 < partsOf(bay)) { part++; render(); } // the rest of a full bay comes before the next bay
  else if (turning) showBay((bay + 1) % BAYS.length);
  else if (part) { part = 0; render(); }
}, 10000);
// Left, Right, Home and End move between the bays, as the ARIA tabs pattern asks.
$('bays').addEventListener('keydown', (e) => {
  const to = { ArrowRight: bay + 1, ArrowLeft: bay - 1, Home: 0, End: BAYS.length - 1 }[e.key];
  if (to == null) return;
  e.preventDefault();
  showBay((to + BAYS.length) % BAYS.length, true);
  $(`bay-${bay}`)?.focus();
});

// The lids are as big as the screen allows: two rows of them, the plank under them and a little air must end at
// the bottom edge. A lid is as wide as its column. Its picture is 16 wide and 10 high, or lower when the height is
// what runs out: the picture then stands in the middle of a wider strip of felt. A narrow page scrolls, so there
// the CSS lays the lids out.
function fitLobby() {
  const lids = $('lids');
  if (!room || $('lobby').hidden) return;
  if (!matchMedia('(min-width: 900px)').matches) { lids.removeAttribute('style'); $('lobby').style.minHeight = ''; return; }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const cols = Math.max(4, Math.ceil(lids.children.length / 2)), rows = Math.ceil(lids.children.length / cols);
  // First the lids with no picture at all, so nothing is too tall while the room is measured.
  lids.style.setProperty('--cols', cols);
  lids.style.setProperty('--th', '0px');
  lids.style.setProperty('--lw', `${(lids.firstElementChild?.clientWidth ?? 0) / rem}rem`); // sets the size of the names
  const end = innerHeight - 1.75 * rem; // 1.75rem: the plank's shadow and the air under it
  // The lobby is as tall as the screen, so the plank and the join sheet end at the same place whichever bay shows.
  $('lobby').style.minHeight = `${end - $('lobby').getBoundingClientRect().top - scrollY}px`;
  const top = document.querySelector('.table').getBoundingClientRect().bottom + scrollY + parseFloat(getComputedStyle($('lobby')).rowGap);
  const wide = lids.querySelector('.thumb')?.clientWidth ?? 0;
  const spare = end - top - $('shelf').offsetHeight; // the height the rows of pictures can share
  lids.style.setProperty('--th', `${Math.max(2.5, Math.min(wide * 0.625, spare / rows) / rem).toFixed(3)}rem`);
}
addEventListener('resize', fitLobby);
new ResizeObserver(() => requestAnimationFrame(fitLobby)).observe(document.querySelector('.table')); // a seat's line can wrap when its lag arrives: the shelf gives the height back
document.fonts?.ready.then(fitLobby); // the real typefaces set the real heights

// The results of the game that just ended, and nothing else: who won, how long it took, and a score sheet with
// what each player did (the game's own stats) and what the place adds to tonight's scores. The scores themselves
// are on the lobby's table.
function renderResults(host) {
  const info = GAMES.find((g) => g.id === room.gameId);
  const ranked = (room.results || []).flatMap((group, i) => group.map((id) => [i, R.seatOf(room, id)])).filter(([, s]) => s);
  const top = ranked.filter(([i]) => i === 0).map(([, s]) => s);
  const draw = top.length > 1 && top.length === ranked.length;
  const wonBy = winnerSide(room.sides, top.map((s) => s.id)); // a team game names the team
  const cols = room.stats?.cols ?? [];
  const many = ranked.length > 8; // nine rows and more: two sheets side by side under a short winner's line
  const half = Math.ceil(ranked.length / 2);
  const sheet = (rows) => h('table', { class: 'score' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Place' }), h('th', { scope: 'col', text: 'Player' }),
      cols.map((c) => h('th', { scope: 'col', class: 'num', text: c })), h('th', { scope: 'col', class: 'num', text: 'Tonight' }))),
    h('tbody', {}, rows.map(([i, s]) => h('tr', { class: i ? null : 'first' },
      h('td', { class: 'place', text: places(i) }),
      h('th', { scope: 'row' }, h('span', { class: 'who' }, token(s.token, s.name), h('span', { class: 'name', text: s.name }))),
      cols.map((c, k) => h('td', { class: 'num', text: room.stats.rows[s.id]?.[k] ?? '' })),
      h('td', { class: 'num won', text: i < 3 ? `+${3 - i}` : '' })))));
  $('results').className = 'tv-results' + (many ? ' many' : ranked.length <= 4 ? ' few' : '');
  $('results').replaceChildren(
    h('section', { class: 'winner' },
      h('h2', { text: `${info ? info.name : 'Game'}: results` }),
      !draw && top.length <= 4 && h('div', { class: 'champs' }, top.map((s) => token(s.token, s.name))),
      h('p', { class: 'win', text: draw ? 'A draw' : wonBy != null ? `The ${TEAMS[wonBy]} wins` : top.length > 1 ? `${namesText(top.map((s) => s.name))} share the win` : top.length ? `${top[0].name} wins` : 'Nobody finished' }),
      h('p', { class: 'meta', text: `${ranked.length} players, played in ${timeText(room.took)}` }),
      h('p', { class: 'status', role: 'status', text: host ? `${host.name} picks what is next.` : '' })),
    h('section', { class: 'sheet', 'aria-label': 'Score sheet' },
      many ? [sheet(ranked.slice(0, half)), sheet(ranked.slice(half))] : sheet(ranked),
      h('p', { class: 'fine', text: 'Tonight: what each place adds to tonight\'s scores. They are on the shelf screen, between games.' })));
}

// ---------- start ----------

// Any click or key press on the TV turns the sound on, so a remote does not have to reach the button. The button
// stays as the visible way to do it.
const soundOn = () => { if (!sound.on) sound.unlock().then(() => { sound.play('join'); render(); }); };
addEventListener('click', soundOn);
addEventListener('keydown', soundOn);
setInterval(() => { if (R.sweep(room, Date.now())) pushRoom(); }, 1000);
const saved = loadSaved();
open(saved ? saved.code : makeCode(), saved ? 6 : 0, saved);

// tv.html?lag: a line in the corner with the frames this page draws a second and the time a message takes from
// each phone to the TV and back. When the controls feel late it tells a slow TV from slow Wi-Fi.
if (new URLSearchParams(location.search).has('lag')) {
  const line = document.body.appendChild(h('p', { class: 'lagline', 'aria-hidden': 'true' })); // it changes every second: not for a screen reader
  let frames = 0, since = performance.now();
  requestAnimationFrame(function count(now) {
    frames++;
    if (now - since >= 1000) {
      const links = room.seats.filter((s) => !s.away && s.rtt != null).map((s) => `${s.name} ${s.rtt} ms`);
      line.textContent = [`${Math.round((frames * 1000) / (now - since))} frames a second`, ...links].join(' \u00b7 ');
      frames = 0;
      since = now;
    }
    requestAnimationFrame(count);
  });
}
