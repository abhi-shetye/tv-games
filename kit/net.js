// Links between the phones and the TV: WebRTC data channels, with PeerJS's public broker doing the
// join handshake. `Peer` is the global from vendor/peerjs.min.js. Messages are JSON, under 16 KB each.
// ponytail: public PeerJS broker; self-host peerjs-server and name it in OPTS if it proves unreliable.

const OPTS = { debug: 0 };
const PREFIX = 'tvgames-';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels (no accidental words), no look-alikes
export const PING_MS = 2000;
export const DEAD_MS = 6000;
// Two channels on one link. The first is PeerJS's own: in order, nothing lost, for everything that must arrive
// (a button, a card, the room). The second, FAST, is ours and has no order: on Wi-Fi one late packet holds up
// every packet behind it on an ordered channel, and a stick then freezes for a moment. On FAST a late packet holds
// up nothing. Each FAST message carries a number, and the TV drops one that is older than the last it heard.
const CHANNEL = { reliable: true, serialization: 'json' };
const FAST = 'tvg-fast';

// Raise this by one with every push that changes what the TV or a phone runs. A page left open, or one the
// browser kept a copy of, still runs the old files: a phone like that showed an empty screen for a game it did
// not know. The TV and each phone tell each other this number, and the older page calls freshen().
export const VERSION = 22;

// Fetch every file this page loaded again, past the browser's copies, then reload. False when that was tried in
// the last 10 minutes, so two pages can never keep reloading each other.
export async function freshen() {
  try {
    if (Date.now() - Number(sessionStorage.getItem('tvg.fresh')) < 600e3) return false;
    sessionStorage.setItem('tvg.fresh', String(Date.now()));
  } catch { return false; } // nowhere to note the try: do not risk a loop
  const mine = new Set([location.href.split('#')[0], ...performance.getEntriesByType('resource').map((r) => r.name)]);
  const fetched = Promise.allSettled([...mine].filter((u) => u.startsWith(`${location.origin}/`)).map((u) => fetch(u, { cache: 'reload' })));
  await Promise.race([fetched, new Promise((done) => setTimeout(done, 5000))]); // a slow network does not hold the page
  location.reload();
  return true;
}

export function makeCode(rnd = Math.random) {
  return Array.from({ length: 4 }, () => LETTERS[Math.floor(rnd() * LETTERS.length)]).join('');
}

// "bc df" -> "BCDF"; anything that cannot be a room code -> null.
export function cleanCode(text) {
  const code = String(text ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  return code.length === 4 && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

function wrap(conn) {
  const link = {
    onmessage: null,
    onclose: null,
    send(msg) { if (conn.open) conn.send(msg); },
    close() { try { conn.close(); } catch { /* already gone */ } },
  };
  conn.on('data', (msg) => link.onmessage?.(msg));
  // The phone opens FAST on the same link. PeerJS would take any new channel for its own, so ours is caught first.
  const pc = conn.peerConnection, theirs = pc?.ondatachannel;
  if (pc) {
    pc.ondatachannel = (e) => {
      if (e.channel.label !== FAST) return theirs?.call(pc, e);
      e.channel.onmessage = (m) => { try { link.onmessage?.(JSON.parse(m.data)); } catch { /* not ours */ } };
    };
  }
  conn.on('close', () => link.onclose?.());
  conn.on('error', () => link.onclose?.());
  return link;
}

// TV side. on.open(): phones can join now. on.link(link): a phone connected.
// on.down(): the broker is unreachable (linked phones keep working). on.taken(): the code is in use.
export function hostRoom(code, on) {
  let peer, timer, stopped = false;

  function start() {
    peer = new Peer(PREFIX + code, OPTS);
    peer.on('open', () => on.open?.());
    peer.on('connection', (conn) => on.link(wrap(conn)));
    peer.on('disconnected', () => { on.down?.(); again(); });
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id') { stopped = true; clearTimeout(timer); on.taken?.(); return; }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) on.down?.();
      again();
    });
  }

  function again() {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (stopped) return;
      if (peer.destroyed) start();
      else if (peer.disconnected) peer.reconnect();
    }, 3000);
  }

  start();
  return { stop() { stopped = true; clearTimeout(timer); peer.destroy(); } };
}

// Why a dial failed, from PeerJS's error types. Any other error from the peer is about the join service.
const WHY = { 'peer-unavailable': 'missing', 'browser-incompatible': 'unsupported', webrtc: 'blocked' };

// Phone side. Keeps the link alive by itself: it pings, notices a dead link and dials again.
// on.state(s): 'connecting' | 'open' | 'retrying' (the link dropped, dialling again), or why the last dial failed:
//   'unsupported' (this browser has no WebRTC) | 'offline' (the join service does not answer)
//   | 'missing' (no board has this code) | 'blocked' (the board is there, but no link to it opens).
// There is no relay: PeerJS's default TURN servers are gone, so a phone must reach the TV directly (same Wi-Fi).
// ponytail: no relay; add a TURN server to OPTS.config if phones on other networks must join.
// on.open(): say hello now. on.message(msg): anything from the TV except pongs.
export function joinRoom(code, on) {
  let peer, conn, fast = null, seq = 0, timer, waiting = false, asked = false, left = false, tries = 0, dialled = 0, lastPong = 0, lastBeat = Date.now();
  const session = { state: 'connecting', rtt: null, send, poke, leave };

  function set(state) {
    if (session.state === state) return;
    session.state = state;
    on.state?.(state);
  }

  function connect() {
    if (left) return;
    clearTimeout(timer);
    waiting = false;
    asked = false;
    dialled = Date.now();
    if (peer && !peer.destroyed && !peer.disconnected) return dial();
    peer?.destroy();
    const p = peer = new Peer(OPTS);
    p.on('open', () => { if (p === peer) dial(); });
    p.on('error', (err) => { if (p === peer) retry(WHY[err.type] ?? 'offline'); });
  }

  function dial() {
    asked = true; // the join service answered and the TV is being asked: a failure from here on is not 'offline'
    try { conn?.close(); } catch { /* already gone */ }
    const c = conn = peer.connect(PREFIX + code, CHANNEL);
    c.on('open', () => {
      if (c !== conn) return;
      tries = 0;
      lastPong = Date.now();
      try { // without FAST everything still works, on the ordered channel
        const dc = c.peerConnection.createDataChannel(FAST, { ordered: false });
        dc.onopen = () => { if (c === conn) fast = dc; };
        dc.onclose = () => { if (fast === dc) fast = null; };
      } catch { /* an old browser: the ordered channel carries it all */ }
      set('open');
      on.open?.();
    });
    c.on('data', (msg) => {
      if (c !== conn) return;
      if (msg && msg.t === 'pong') { lastPong = Date.now(); session.rtt = lastPong - msg.ts; return; }
      on.message?.(msg);
    });
    c.on('close', () => { if (c === conn) retry('blocked'); });
    c.on('error', () => { if (c === conn) retry('blocked'); });
  }

  function retry(why) {
    if (left) return;
    const old = conn;
    conn = null;
    fast = null;
    try { old?.close(); } catch { /* already gone */ }
    set(session.state === 'open' ? 'retrying' : why); // a link that was open gets one redial before a reason shows
    clearTimeout(timer);
    waiting = true;
    timer = setTimeout(connect, Math.min(500 * 2 ** tries++, 8000));
  }

  const beat = setInterval(() => {
    const now = Date.now();
    if (now - lastBeat > 2 * PING_MS) lastPong = now; // the phone was asleep: give the link a fresh chance
    lastBeat = now;
    if (conn?.open) {
      if (now - lastPong > DEAD_MS) return retry('blocked');
      conn.send({ t: 'ping', ts: now, rtt: session.rtt });
    } else if (!waiting && now - dialled > 10000) retry(asked ? 'blocked' : 'offline'); // a dial that never opened
  }, PING_MS);

  // newest: this message is the state of a stick or a touchpad, and a newer one replaces it. It goes on FAST with
  // a number, so the TV can drop it when it comes in late. Everything else goes in order.
  function send(msg, newest) {
    if (!conn?.open) return;
    if (!newest) return conn.send(msg);
    const numbered = { ...msg, n: ++seq };
    if (fast?.readyState === 'open') { try { return fast.send(JSON.stringify(numbered)); } catch { /* it just closed */ } }
    conn.send(numbered);
  }

  // Call when the page becomes visible again: dial now instead of waiting out the backoff.
  function poke() {
    if (left || conn?.open) return;
    tries = 0;
    connect();
  }

  function leave() {
    left = true;
    clearInterval(beat);
    clearTimeout(timer);
    peer?.destroy();
  }

  connect();
  return session;
}
