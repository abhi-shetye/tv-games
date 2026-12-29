// Links between the phones and the TV: WebRTC data channels, with PeerJS's public broker doing the
// join handshake. `Peer` is the global from vendor/peerjs.min.js. Messages are JSON, under 16 KB each.
// ponytail: public PeerJS broker; self-host peerjs-server and name it in OPTS if it proves unreliable.

const OPTS = { debug: 0 };
const PREFIX = 'tvgames-';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels (no accidental words), no look-alikes
export const PING_MS = 2000;
export const DEAD_MS = 6000;
// ponytail: one ordered channel for everything; add an unordered one for stick input if lag spikes show.
const CHANNEL = { reliable: true, serialization: 'json' };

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

// Phone side. Keeps the link alive by itself: it pings, notices a dead link and dials again.
// on.state(s): 'connecting' | 'open' | 'retrying' | 'missing' (no board has this code).
// on.open(): say hello now. on.message(msg): anything from the TV except pongs.
export function joinRoom(code, on) {
  let peer, conn, timer, waiting = false, left = false, tries = 0, dialled = 0, lastPong = 0, lastBeat = Date.now();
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
    dialled = Date.now();
    if (peer && !peer.destroyed && !peer.disconnected) return dial();
    peer?.destroy();
    const p = peer = new Peer(OPTS);
    p.on('open', () => { if (p === peer) dial(); });
    p.on('error', (err) => {
      if (p !== peer) return;
      if (err.type === 'peer-unavailable') set('missing');
      retry();
    });
  }

  function dial() {
    try { conn?.close(); } catch { /* already gone */ }
    const c = conn = peer.connect(PREFIX + code, CHANNEL);
    c.on('open', () => {
      if (c !== conn) return;
      tries = 0;
      lastPong = Date.now();
      set('open');
      on.open?.();
    });
    c.on('data', (msg) => {
      if (c !== conn) return;
      if (msg && msg.t === 'pong') { lastPong = Date.now(); session.rtt = lastPong - msg.ts; return; }
      on.message?.(msg);
    });
    c.on('close', () => { if (c === conn) retry(); });
    c.on('error', () => { if (c === conn) retry(); });
  }

  function retry() {
    if (left) return;
    const old = conn;
    conn = null;
    try { old?.close(); } catch { /* already gone */ }
    if (session.state === 'open') set('retrying');
    clearTimeout(timer);
    waiting = true;
    timer = setTimeout(connect, Math.min(500 * 2 ** tries++, 8000));
  }

  const beat = setInterval(() => {
    const now = Date.now();
    if (now - lastBeat > 2 * PING_MS) lastPong = now; // the phone was asleep: give the link a fresh chance
    lastBeat = now;
    if (conn?.open) {
      if (now - lastPong > DEAD_MS) return retry();
      conn.send({ t: 'ping', ts: now, rtt: session.rtt });
    } else if (!waiting && now - dialled > 10000) retry(); // a dial that never opened
  }, PING_MS);

  function send(msg) { if (conn?.open) conn.send(msg); }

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
