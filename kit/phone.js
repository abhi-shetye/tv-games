// The controller page on a phone: join a room, sit in the lobby, run the host menu, show the game's pad.
import { joinRoom, cleanCode, VERSION, freshen } from './net.js';
import { h, token, tokenInfo, patch, places, FACES, wear, initialOf, timeText, namesText } from './pieces.js';
import * as pads from './pads.js';
import { TEAMS, SHORT, winnerSide } from './teams.js';
import { GAMES, KINDS } from '../games/index.js';
import { thumb } from '../games/thumbs.js';

const $ = (id) => document.getElementById(id);
const main = $('main');
// ?as=name gives a tab its own identity, so one laptop can pretend to be several phones when testing.
const ME = 'tvg.me' + (new URLSearchParams(location.search).get('as') ?? '');

let me = loadMe();
let code = cleanCode(location.hash);
let session = null, view = null, bye = null, shown = '', fresh = false;
let game = null, gameKey = '', gameFn = null;

// Android 17 and later keep a browser off the local network until it holds "Nearby devices", and nothing asks
// for it. The user agent always says Android 10, so the real version comes from client hints (Chromium only).
let android = 0; // 0: not Android, or a browser that does not say; 1: Android, version unknown
navigator.userAgentData?.getHighEntropyValues(['platformVersion']).then((ua) => {
  if (ua.platform !== 'Android') return;
  android = parseInt(ua.platformVersion, 10) || 1;
  if (shown === 'wait') render();
}).catch(() => { /* no hints: the general advice still shows */ });

// ---------- who this phone is ----------

function loadMe() {
  let m = {};
  try { m = JSON.parse(localStorage.getItem(ME)) || {}; } catch { /* private mode or bad data */ }
  const secret = typeof m.secret === 'string' && m.secret.length >= 16
    ? m.secret
    : [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { secret, name: typeof m.name === 'string' ? m.name : '', token: Number.isInteger(m.token) ? m.token : null, face: typeof m.face === 'string' ? m.face : '' };
}
function saveMe() {
  try { localStorage.setItem(ME, JSON.stringify(me)); } catch { /* private mode */ }
}

// ---------- the link to the TV ----------

function start() {
  bye = null;
  view = null;
  session?.leave();
  session = joinRoom(code, {
    state: render,
    open() {
      fresh = true;
      session.send({ t: 'hello', secret: me.secret, name: me.name, token: me.token, face: me.face, v: VERSION });
      wake();
    },
    message(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'room' && Array.isArray(msg.seats) && Array.isArray(msg.playing)) {
        view = msg;
        wear(view.seats); // every piece drawn from here on shows the face its player chose
        const mine = seat(view.you);
        if (mine && (mine.token !== me.token || mine.name !== me.name || mine.face !== me.face)) { me.token = mine.token; me.name = mine.name; me.face = mine.face || ''; saveMe(); }
        render();
        if (fresh && game) session.send({ t: 'ready' }); // back after a drop: ask the game for the full view again
        fresh = false;
      } else if (msg.t === 'game') {
        try { gameFn?.(msg.d); } catch (err) { console.error(err); }
      } else if (msg.t === 'bye') {
        session.leave();
        session = null;
        view = null;
        if (msg.why === 'old' && msg.v > VERSION) { // the TV runs a newer copy of the site: get it and come back
          shown = '';
          main.replaceChildren(h('h1', { tabindex: '-1', text: 'One moment' }),
            h('p', { class: 'lead-text', role: 'status', text: 'The TV runs a newer copy of TV Games. This phone is getting it now.' }));
          freshen().then((going) => { if (!going) { bye = 'old'; render(); } }); // not going: that was just tried
          return;
        }
        bye = String(msg.why);
        render();
      }
    },
  });
  saveMe();
  render();
}

function leave() {
  const s = session;
  s?.send({ t: 'leave' });
  setTimeout(() => s?.leave(), 300);
  session = null;
  view = null;
  bye = null;
  code = null;
  history.replaceState(null, '', location.pathname + location.search);
  render();
}

const seat = (id) => view?.seats.find((s) => s.id === id);
const cmd = (name, extra) => session?.send({ t: 'host', cmd: name, ...extra });
const gameInfo = () => GAMES.find((g) => g.id === view?.game);
let shelf = KINDS[0][0]; // the kind of game the lobby's list shows

// The host's switches for a game (switches in games/index.js), as this phone last left them: { [game id]: { [switch id]: true } }.
const OPTS = 'tvg.opts';
let ticked = {};
try { ticked = JSON.parse(localStorage.getItem(OPTS)) || {}; } catch { /* private mode or bad data: every switch is off */ }
const optsOf = (g) => (g.switches ? Object.fromEntries(g.switches.map((sw) => [sw.id, ticked[g.id]?.[sw.id] === true])) : undefined);
function tick(g, sw, on) {
  ticked[g.id] = { ...ticked[g.id], [sw.id]: on };
  try { localStorage.setItem(OPTS, JSON.stringify(ticked)); } catch { /* private mode: it lasts until the page closes */ }
}

// The shelf's tabs: Left, Right, Home and End move between them, as the ARIA tabs pattern asks.
function tabKeys(e) {
  const i = KINDS.findIndex(([kind]) => kind === shelf);
  const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: KINDS.length - 1 }[e.key];
  if (to == null) return;
  e.preventDefault();
  setShelf(KINDS[(to + KINDS.length) % KINDS.length][0]);
  $(`tab-${shelf}`)?.focus();
}
// The TV's shelf turns to the kind the host is looking at, so the whole table sees those games.
function setShelf(kind) {
  shelf = kind;
  if (view?.host === view?.you) cmd('shelf', { kind });
  render();
}
const points = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;

let lock = null;
async function wake() {
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed: the screen may dim */ }
}

// ---------- screens ----------

const CONN = { retrying: 'Reconnecting to the TV', missing: 'Looking for the TV', offline: 'No connection', blocked: 'Cannot reach the TV', unsupported: 'Cannot connect' };
function showConn() {
  const el = $('conn');
  const s = session?.state;
  const lag = session?.rtt != null ? `, ${session.rtt} ms` : '';
  el.textContent = !session ? '' : s === 'open' ? `Room ${code}${lag}` : CONN[s] ?? 'Connecting';
  el.className = 'conn' + (session && s !== 'open' ? ' bad' : '');
  // In a room the wordmark is not a link: a stray tap on it would leave the game.
  if (session) $('home').removeAttribute('href'); else $('home').setAttribute('href', './');
}

// The wait screen, by the link's state: what is wrong first, then what to check on this phone.
function waitLines() {
  switch (session?.state) {
    case 'open': return ['Connected. Waiting for the TV to answer.'];
    case 'missing': return [`No board is open with code ${code}. Check the code on the TV.`];
    case 'offline': return ['This phone cannot reach the join service.', 'Check that the phone is online.', 'Turn off any ad blocker or VPN.'];
    case 'blocked': return [
      'The TV is there, but this phone cannot get through to it.',
      android >= 17 && 'Let the browser reach your Wi-Fi: open the phone\'s Settings, then Apps, Chrome (or the browser this page is in), Permissions, Nearby devices, and choose Allow.',
      'Use the same Wi-Fi as the TV, not mobile data or a guest network.',
      'Turn off any VPN.',
      !android && 'On an iPhone, open this page in Safari.',
    ].filter(Boolean);
    case 'unsupported': return ['This browser cannot link to the TV. Open this page in Chrome, or in Safari on an iPhone.'];
    default: return ['Looking for the TV.'];
  }
}

function hostMenu() {
  if (view.host !== view.you) return [];
  return h('details', { class: 'host-menu', 'data-k': 'hostmenu' },
    h('summary', { 'data-f': 'hostmenu', text: 'Host menu' }),
    h('div', { class: 'menu' },
      gameInfo()?.turns && h('button', { class: 'btn quiet', type: 'button', 'data-f': 'skip', text: 'Skip this turn', onclick: () => cmd('skip') }),
      h('button', { class: 'btn warn', type: 'button', 'data-f': 'end', text: 'End game', onclick: () => cmd('quit') }),
      muteButton(),
      handOver()));
}
// The host gives the role to another player who is here. It shows on every screen the host has: the lobby,
// the host menu in a game and the results. Two steps (choose, then Hand over): the host cannot take it back.
const heirs = () => view.seats.filter((s) => s.id !== view.you && !s.away);
function handOver() {
  if (!heirs().length) return null;
  return h('form', { class: 'field hand', onsubmit(e) { e.preventDefault(); cmd('give', { id: e.target.elements.give.value }); } },
    h('label', { for: 'give', text: 'Hand the host role to' }),
    h('select', { id: 'give', name: 'give', required: true, 'data-f': 'give' },
      h('option', { value: '', text: 'Choose a player' }), heirs().map((s) => h('option', { value: s.id, text: s.name }))),
    h('button', { class: 'btn quiet', type: 'submit', 'data-f': 'give-go', text: 'Hand over' }));
}
// The host clears tonight's scores. The phone asks twice, and the two buttons change places for the second
// question: neither a stray tap nor a double tap gets through. A native confirm() would stop this page, and a
// phone that is silent for 20 seconds loses the host role.
let wipe = 0; // 0: the button; 1: the first question; 2: the second; 3: sent, waiting for the TV; 4: cleared
function ask(n) {
  wipe = n;
  if (n === 3) return cmd('clear'); // the screen changes when the TV answers
  render();
  $(n ? 'wipe-keep' : 'wipe-open')?.focus(); // the safe button has the focus, so a held Enter key clears nothing
}
function clearScores() {
  const scored = view.seats.filter((s) => s.points).length;
  if (!scored) { // nothing to clear; right after a clear (3, then 4) the phone says so until someone scores again
    wipe = wipe >= 3 ? 4 : 0;
    return wipe ? h('p', { class: 'fine', role: 'status', text: 'Tonight\'s scores are cleared. Everyone is back at 0 points.' }) : null;
  }
  if (wipe === 4) wipe = 0;
  if (!wipe) return h('p', {}, h('button', { class: 'btn quiet', type: 'button', id: 'wipe-open', 'data-f': 'wipe-open', text: 'Clear tonight\'s scores', onclick: () => ask(1) }));
  const keep = h('button', { class: 'btn quiet', type: 'button', id: 'wipe-keep', 'data-f': 'wipe-keep', text: 'Keep the scores', onclick: () => ask(0) });
  const go = h('button', { class: 'btn warn', type: 'button', 'data-f': 'wipe-go', text: wipe === 1 ? 'Clear the scores' : 'Yes, clear them', onclick: () => ask(Math.min(3, wipe + 1)) });
  return h('div', { class: 'ask', role: 'group', 'aria-labelledby': 'wipe-q' },
    h('p', { id: 'wipe-q', role: 'alert' }, h('strong', { text: wipe === 1 ? 'Clear tonight\'s scores?' : 'Are you sure?' }),
      wipe === 1 ? ` All ${view.seats.length} players go back to 0 points.` : ' The scores cannot be brought back.'),
    h('div', { class: 'row-actions' }, wipe === 1 ? [keep, go] : [go, keep]));
}
function muteButton() {
  return h('button', { class: 'btn quiet', type: 'button', 'data-f': 'mute', 'aria-pressed': String(!!view.muted), text: view.muted ? 'Turn TV sound back on' : 'Mute TV sound', onclick: () => cmd('mute', { on: !view.muted }) });
}

const SCREENS = {
  join: {
    build() {
      const codeIn = h('input', { id: 'code', class: 'code', maxlength: '4', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next', value: code ?? '', 'aria-describedby': 'code-hint' });
      // The code came with the link (the QR code): the name is the one thing left to type, so the cursor starts there.
      const nameIn = h('input', { id: 'name', maxlength: '16', autocomplete: 'nickname', enterkeyhint: 'go', value: me.name, 'data-first': !!code });
      const err = h('p', { class: 'error', role: 'alert' });
      const form = h('form', {
        class: 'stack', novalidate: true,
        onsubmit(e) {
          e.preventDefault();
          const c = cleanCode(codeIn.value);
          const n = nameIn.value.trim();
          const fail = (input, text) => { // say what to fix, mark the field for screen readers and go to it
            err.textContent = text;
            for (const i of [codeIn, nameIn]) i.setAttribute('aria-invalid', String(i === input));
            input.focus();
          };
          if (!c) return fail(codeIn, 'Room codes are four letters, like BCDF. Check the code on the TV.');
          if (!n) return fail(nameIn, 'Type a name so the others know who you are.');
          me.name = [...n].slice(0, 16).join('');
          code = c;
          history.replaceState(null, '', `${location.pathname}${location.search}#${c}`);
          start();
        },
      },
        h('div', { class: 'field' }, h('label', { for: 'code', text: 'Room code' }), codeIn, h('p', { class: 'hint', id: 'code-hint', text: 'Four letters, shown on the TV.' })),
        h('div', { class: 'field' }, h('label', { for: 'name', text: 'Your name' }), nameIn),
        err,
        h('button', { class: 'btn wide', type: 'submit', text: 'Join' }));
      return [
        h('h1', { tabindex: '-1', text: 'Join the game' }),
        form,
        h('p', { class: 'fine', text: 'Your name is kept on this phone and shown on the TV and to the players in the room. Nothing is stored on a server.' }),
      ];
    },
  },

  wait: {
    build: () => [
      h('h1', { tabindex: '-1', text: `Room ${code}` }),
      h('div', { class: 'stack', id: 'wait-msg', role: 'status' }),
      h('p', {}, h('button', { class: 'btn quiet', type: 'button', text: 'Use another code', onclick: leave })),
    ],
    update() {
      patch($('wait-msg'), `${session?.state} ${android}`, () => {
        const [what, ...checks] = waitLines();
        return [
          h('p', { class: 'lead-text', text: what }),
          checks.length && h('ul', { class: 'checks' }, checks.map((text) => h('li', { text }))),
          checks.length && h('p', { class: 'fine', text: 'This page keeps trying and joins by itself.' }),
        ];
      });
    },
  },

  bye: {
    build: () => [
      h('h1', { tabindex: '-1', text: bye === 'full' ? 'The room is full' : bye === 'removed' ? 'Removed from the room' : bye === 'old' ? 'This phone has an old copy' : 'Could not join' }),
      h('p', { class: 'lead-text', text: bye === 'full' ? 'A room holds 16 players. Ask the host to remove a seat that is no longer used.' : bye === 'removed' ? 'The host removed you from the room.'
        : bye === 'old' ? 'The TV runs a newer copy of TV Games than this phone. Close this tab, then scan the code on the TV again.' : 'This phone could not join. Reload the page and try again.' }),
      h('p', {}, h('button', { class: 'btn', type: 'button', text: 'Join again', onclick: start })),
    ],
  },

  lobby: {
    build() {
      const nameIn = h('input', { id: 'rename', maxlength: '16', autocomplete: 'nickname', value: me.name });
      return [
        h('h1', { tabindex: '-1', text: `Room ${code}` }),
        h('p', { class: 'lead-text', id: 'l-lead' }),
        // Who you are comes first, in one row that opens: a new guest wants their name and piece right, not the 28 games.
        h('details', { class: 'me', 'data-k': 'me' },
          h('summary', {}, h('span', { id: 'r-me', class: 'me-line' }), h('span', { class: 'change', text: 'Change' })),
          h('form', {
            class: 'inline-form',
            onsubmit(e) {
              e.preventDefault();
              const n = [...nameIn.value.trim()].slice(0, 16).join('');
              if (!n) return nameIn.focus();
              session?.send({ t: 'me', name: n });
              e.target.closest('details').open = false;
            },
          }, h('div', { class: 'field' }, h('label', { for: 'rename', text: 'Your name' }), nameIn), h('button', { class: 'btn', type: 'submit', text: 'Save' })),
          h('div', { id: 'r-pieces' })),
        h('div', { class: 'two-col gap stack' }, h('section', { id: 'r-games', class: 'stack' }), h('section', { id: 'r-seats', class: 'stack' })),
        h('p', {}, h('button', { class: 'btn quiet', type: 'button', text: 'Leave the room', onclick: leave })),
      ];
    },
    update() {
      const amHost = view.host === view.you;
      const mine = seat(view.you);
      const here = view.seats.filter((s) => !s.away && !s.sitOut).length;
      // The host is told once, up here, when the table is too small for any game: not under each of the 28 games.
      $('l-lead').textContent = !amHost ? `You are in. ${seat(view.host)?.name ?? 'The host'} picks the game.`
        : here < 2 ? 'You are the host. A game needs 2 players or more, so wait for the others to join.'
        : `You are the host. ${here} players are in. Pick a game when everyone is here.`;

      patch($('r-games'), JSON.stringify([amHost, here, view.muted, shelf]), () => [
        h('h2', { class: 'rule', text: amHost ? 'Pick a game' : 'On the shelf' }),
        h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Kinds of game', onkeydown: tabKeys }, KINDS.map(([kind, label]) => h('button', {
          type: 'button', role: 'tab', id: `tab-${kind}`, 'data-f': `tab-${kind}`, 'aria-selected': String(kind === shelf), 'aria-controls': 'shelf-panel',
          tabindex: kind === shelf ? '0' : '-1', onclick: () => setShelf(kind),
        }, label, h('span', { class: 'n', text: ` ${GAMES.filter((g) => g.kind === kind).length}` })))),
        h('div', { id: 'shelf-panel', role: 'tabpanel', 'aria-labelledby': `tab-${shelf}` }, h('ul', { class: 'pick-list' }, GAMES.filter((g) => g.kind === shelf).map((g) => {
          const short = here < g.min;
          const seats = g.counts ? Math.max(0, ...g.counts.filter((c) => c <= here)) : g.max;
          const range = g.min === g.max ? `${g.min} players` : g.counts ? (g.counts.length > 2 ? `${g.min} to ${g.max} players, in pairs` : `${g.counts.join(' or ')} players`) : `${g.min} to ${g.max} players`;
          // What the game is always shows. A note is added only when this table changes something about it.
          const note = short ? (here < 2 && g.min === 2 ? '' : `Needs ${g.min} players. ${here} ${here === 1 ? 'is' : 'are'} here.`)
            : here > seats ? `${seats} play at a time. Whoever has waited longest plays next.` : '';
          return h('li', {}, thumb(g),
            h('div', { class: 'what' },
              h('h3', { text: g.name }),
              h('p', { class: 'fine', text: range }),
              h('p', { class: 'why', text: g.blurb }),
              note && h('p', { class: 'note', text: note })),
            // A house rule of this game that the host can turn on. It is sent with "Play", and the phone remembers it.
            amHost && g.switches?.map((sw) => h('label', { class: 'switch' },
              h('input', { type: 'checkbox', 'data-f': `sw-${g.id}-${sw.id}`, checked: ticked[g.id]?.[sw.id] === true, onchange: (e) => tick(g, sw, e.target.checked) }),
              h('span', {}, h('strong', { text: sw.label }), h('span', { class: 'fine', text: sw.note })))),
            amHost && h('button', { class: 'btn', type: 'button', disabled: short, 'data-f': `pick-${g.id}`, 'aria-label': `Play ${g.name}`, text: 'Play', onclick: () => cmd('start', { game: g.id, opts: optsOf(g) }) }),
            // A game that can be played both ways: this one starts it with the two teams of the lobby.
            amHost && g.teams === 'either' && h('button', { class: 'btn quiet', type: 'button', disabled: short, 'data-f': `pickt-${g.id}`, 'aria-label': `Play ${g.name} in teams`, text: 'Play in teams', onclick: () => cmd('start', { game: g.id, teams: true, opts: optsOf(g) }) }));
        }))),
        amHost && h('p', {}, muteButton()),
      ]);

      if (!amHost) wipe = 0;
      patch($('r-seats'), JSON.stringify([amHost, view.you, view.host, view.seats, wipe]), () => [
        h('h2', { class: 'rule', text: `At the table (${view.seats.length})` }),
        h('ul', { class: 'seats' }, view.seats.map((s) => {
          const tags = [SHORT[s.team], s.id === view.host && 'Host', s.id === view.you && 'You', s.away && 'Away', s.sitOut && 'Sitting out'].filter(Boolean).join(' · ');
          const row = h('div', { class: 'seat-row' }, token(s.token, s.name), h('span', { class: 'name', text: s.name }), h('span', { class: 'tag', text: tags }));
          if (!amHost) return h('li', { class: s.away ? 'away' : null }, row);
          const other = s.id !== view.you;
          return h('li', { class: s.away ? 'away' : null }, h('details', { 'data-k': `seat-${s.id}` },
            h('summary', { 'data-f': `sum-${s.id}` }, row),
            h('div', { class: 'row-actions' },
              h('button', { class: 'btn quiet', type: 'button', 'data-f': `sit-${s.id}`, text: s.sitOut ? 'Back in the game' : 'Sit out', onclick: () => cmd('sit', { id: s.id, on: !s.sitOut }) }),
              other && h('button', { class: 'btn warn', type: 'button', 'data-f': `rm-${s.id}`, text: 'Remove', onclick: () => cmd('remove', { id: s.id }) }))));
        })),
        amHost && handOver(),
        amHost && clearScores(),
      ]);

      // Tonight's scores are on the TV only, so this line is the piece and the name.
      patch($('r-me'), JSON.stringify([mine.token, mine.name, mine.face, mine.team]), () => [token(mine.token, mine.name), h('span', { class: 'name', text: mine.name }), h('span', { class: 'tag', text: TEAMS[mine.team ?? 0] })]); // the team shows here, so "Change" is seen to change it too

      const taken = view.seats.filter((s) => s.id !== view.you).map((s) => s.token);
      // The piece is the colour and the shape, one of each in the room. The face in its middle is free: the
      // player's initial, or one of the faces, and two players may wear the same one.
      const face = mine.face || '';
      patch($('r-pieces'), JSON.stringify([mine.token, mine.name, face, taken, mine.team]), () => [
        // The team is for the team games only. Both teams may be any size; a game evens out what it can.
        h('fieldset', { class: 'pieces sides' },
          h('legend', { text: 'Your team, for the team games' }),
          TEAMS.map((label, n) => h('label', {},
            h('input', { type: 'radio', name: 'team', value: String(n), 'data-f': `team-${n}`, checked: (mine.team ?? 0) === n, onchange: () => session?.send({ t: 'me', team: n }) }),
            h('span', { class: `side-chip s${n}`, text: label })))),
        h('fieldset', { class: 'pieces' },
          h('legend', { text: 'Your piece' }),
          Array.from({ length: 16 }, (_, n) => h('label', {},
            h('input', { type: 'radio', name: 'piece', value: String(n), 'data-f': `piece-${n}`, checked: mine.token === n, disabled: taken.includes(n), 'aria-label': tokenInfo(n).label + (taken.includes(n) ? ', taken' : ''), onchange: () => session?.send({ t: 'me', token: n }) }),
            token(n, mine.name, false, face)))),
        h('fieldset', { class: 'pieces faces' },
          h('legend', { text: 'Your face' }),
          ['', ...FACES].map((f, n) => h('label', {},
            h('input', { type: 'radio', name: 'face', value: f, 'data-f': `face-${n}`, checked: face === f, 'aria-label': f ? null : `Your initial, ${initialOf(mine.name)}`, onchange: () => session?.send({ t: 'me', face: f }) }),
            h('span', { class: f ? 'face' : 'face initial', text: f || initialOf(mine.name) })))),
      ]);
    },
  },

  watch: {
    build: () => [
      h('h1', { tabindex: '-1', id: 'w-title' }),
      h('p', { class: 'lead-text', text: 'You play in the next game. Watch the TV.' }),
      h('div', { id: 'w-host' }),
    ],
    update() {
      $('w-title').textContent = `${gameInfo()?.name ?? 'A game'} is on`;
      patch($('w-host'), JSON.stringify([view.host === view.you, view.muted, view.game, heirs()]), hostMenu);
    },
  },

  game: {
    build: () => [
      h('div', { class: 'game-top' }, h('h1', { tabindex: '-1', id: 'g-title', class: 'tag' }), fullButton(), h('div', { id: 'g-host' })),
      h('div', { id: 'game-root', class: 'game-root' }),
    ],
    update() {
      $('g-title').textContent = gameInfo()?.name ?? '';
      patch($('g-host'), JSON.stringify([view.host === view.you, view.muted, view.game, heirs()]), hostMenu);
      mountGame();
    },
  },

  // The game that just ended and nothing else: where you came, then everyone with what they did in it.
  // Tonight's scores are on the TV.
  results: {
    build: () => [h('h1', { tabindex: '-1', id: 'res-title' }), h('div', { id: 'res-list', class: 'stack' }), h('div', { id: 'res-host' })],
    update() {
      const info = gameInfo();
      const amHost = view.host === view.you;
      $('res-title').textContent = `${info?.name ?? 'Game'}: results`;
      patch($('res-list'), JSON.stringify([view.results, view.stats, view.took, view.seats, view.you]), () => {
        const ranked = (view.results || []).flatMap((group, i) => group.map((id) => [i, seat(id)])).filter(([, s]) => s);
        const top = ranked.filter(([i]) => i === 0).map(([, s]) => s);
        const draw = top.length > 1 && top.length === ranked.length;
        const my = ranked.find(([, s]) => s.id === view.you)?.[0];
        const shared = ranked.filter(([i]) => i === my).length > 1;
        const wonBy = winnerSide(view.sides, top.map((s) => s.id)); // a team game names the team
        const lead = draw ? 'A draw.'
          : wonBy != null ? (my === 0 ? `Your team wins: the ${TEAMS[wonBy]}.` : `The ${TEAMS[wonBy]} wins.`)
          : my === 0 ? (shared ? 'You share the win.' : 'You win.')
          : my != null ? `You came ${shared ? 'joint ' : ''}${places(my)}. ${namesText(top.map((s) => s.name))} ${top.length > 1 ? 'share the win' : 'wins'}.`
          : top.length ? `${namesText(top.map((s) => s.name))} ${top.length > 1 ? 'share the win' : 'wins'}.` : '';
        const cols = view.stats?.cols ?? [];
        return [
          h('p', { class: 'lead-text', text: lead }),
          h('ol', { class: 'ranking detail' }, ranked.map(([i, s]) => h('li', { class: s.id === view.you ? 'you' : null },
            h('span', { class: 'place', text: places(i) }), token(s.token, s.name), h('span', { class: 'name', text: s.name }),
            h('span', { class: 'tag', text: i < 3 ? `+${points(3 - i)}` : '' }),
            cols.length && h('dl', { class: 'facts' }, cols.map((c, k) => h('div', {}, h('dt', { text: c }), h('dd', { text: view.stats.rows[s.id]?.[k] || '0' }))))))),
          h('p', { class: 'fine', text: `The game took ${timeText(view.took || 0)}. Tonight's scores are on the TV, between games.` }),
        ];
      });
      patch($('res-host'), JSON.stringify([amHost, view.game, view.muted, heirs()]), () => (amHost
        ? [h('div', { class: 'row-actions' },
          info && h('button', { class: 'btn', type: 'button', 'data-f': 'again', text: `Play ${info.name} again`, onclick: () => cmd('start', { game: info.id, teams: !!view.teams, opts: view.opts }) }),
          h('button', { class: 'btn quiet', type: 'button', 'data-f': 'shelf', text: 'Back to the shelf', onclick: () => cmd('quit') })), handOver()]
        : h('p', { class: 'lead-text', text: `${seat(view.host)?.name ?? 'The host'} picks what is next.` })));
    },
  },
};

function render() {
  showConn();
  const kind = !code || !me.name ? 'join'
    : bye ? 'bye'
    : !view ? 'wait'
    : view.phase === 'playing' ? (view.playing.includes(view.you) ? 'game' : 'watch')
    : view.phase === 'results' ? 'results' : 'lobby';
  if (kind !== 'game') unmountGame();
  document.body.classList.toggle('playing', kind === 'game');
  if (kind !== shown) {
    shown = kind;
    main.className = 'page stack' + (kind === 'lobby' ? ' wide' : '');
    main.replaceChildren(...SCREENS[kind].build());
    (main.querySelector('[data-first]') ?? main.querySelector('h1'))?.focus();
  }
  SCREENS[kind].update?.();
}

// ---------- the game's phone screen ----------

// A phone held sideways gives the whole page to the game's pads (kit/ui.css). This button takes the browser's own
// bars away as well, where the browser can do that (an iPhone cannot, so it gets no button). It shows only
// sideways, and not while the page is full screen: the browser has its own way out.
function fullButton() {
  if (!document.fullscreenEnabled) return null;
  return h('button', {
    class: 'btn quiet full', type: 'button', 'data-f': 'full', hidden: !!document.fullscreenElement,
    onclick: () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* refused: the page stays as it is */ }),
  }, h('span', { text: 'Full screen' }));
}
document.addEventListener('fullscreenchange', () => { const el = document.querySelector('.full'); if (el) el.hidden = !!document.fullscreenElement; });

async function mountGame() {
  const info = gameInfo();
  const key = `${view.game}#${view.run}`;
  if (!info || key === gameKey) return;
  unmountGame();
  gameKey = key;
  const root = $('game-root');
  root.replaceChildren();
  try {
    const mod = await import(`../games/${info.id}/phone.js`);
    if (gameKey !== key || !root.isConnected || !view) return;
    const mine = seat(view.you);
    game = mod.default({
      root,
      me: { id: view.you, name: mine.name, token: mine.token },
      players: view.playing.map(seat).filter(Boolean).map(({ id, name, token: piece }) => ({ id, name, token: piece })),
      pads,
      send(msg, newest) { session?.send({ t: 'in', d: msg }, newest); }, // newest: the state of a stick; see kit/net.js
      onMessage(fn) { gameFn = fn; },
      buzz(ms) { if (!view?.muted) navigator.vibrate?.(ms); },
    }) || {};
    session?.send({ t: 'ready' });
  } catch (err) {
    console.error(err);
    root.replaceChildren(h('p', { class: 'error', text: 'This game could not load. Ask the host to end it and start again.' }));
  }
}

function unmountGame() {
  if (!gameKey) return;
  try { game?.stop?.(); } catch (err) { console.error(err); }
  game = null;
  gameFn = null;
  gameKey = '';
}

// ---------- start ----------

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  session?.poke();
  if (session) wake();
});
addEventListener('hashchange', () => {
  const c = cleanCode(location.hash);
  if (c && c !== code) location.reload();
});
document.addEventListener('click', (e) => { // a tap outside the open host menu closes it
  for (const menu of document.querySelectorAll('.host-menu[open]')) if (!menu.contains(e.target)) menu.open = false;
});
document.addEventListener('keydown', (e) => { // Esc closes the open menu the focus is in and goes back to its button
  const open = e.key === 'Escape' && e.target.closest?.('details[open]');
  if (!open) return;
  open.open = false;
  open.querySelector('summary').focus();
});
setInterval(showConn, 2000);

if (code && me.name) start();
else render();
