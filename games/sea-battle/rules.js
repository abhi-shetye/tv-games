// Sea Battle: each player hides a fleet on their own sea, then they take turns to shoot at the other's.
// Pure rules: no DOM and no timers, so Node can test them (test/games.test.js).

export const SIZE = 8;
export const FLEET = [4, 3, 2, 2]; // the length of each ship

// A random fleet: a list of ships, each a list of squares (row * SIZE + col). Ships never overlap.
export function layout(rnd = Math.random) {
  const taken = new Set(), ships = [];
  for (const len of FLEET) {
    for (;;) {
      const across = rnd() < 0.5;
      const r = Math.floor(rnd() * (across ? SIZE : SIZE - len + 1)), c = Math.floor(rnd() * (across ? SIZE - len + 1 : SIZE));
      const ship = Array.from({ length: len }, (_, k) => (across ? r * SIZE + c + k : (r + k) * SIZE + c));
      if (ship.some((sq) => taken.has(sq))) continue;
      ship.forEach((sq) => taken.add(sq));
      ships.push(ship);
      break;
    }
  }
  return ships;
}

// shots[w] holds the squares player w has shot at, on the other player's sea.
export function newGame(rnd = Math.random) {
  return { ships: [layout(rnd), layout(rnd)], ready: [false, false], shots: [[], []], phase: 'place', turn: 0, over: false, winner: null };
}

export function reshuffle(s, who, rnd = Math.random) {
  if (s.phase !== 'place' || s.ready[who] !== false) return false;
  s.ships[who] = layout(rnd);
  return true;
}

export function setReady(s, who) {
  if (s.phase !== 'place' || s.ready[who] !== false) return false;
  s.ready[who] = true;
  if (s.ready.every(Boolean)) s.phase = 'play';
  return true;
}

const sunk = (ship, shots) => ship.every((sq) => shots.includes(sq));
export const afloat = (s, owner) => s.ships[owner].filter((ship) => !sunk(ship, s.shots[1 - owner])).length;

// Player `who` shoots at square i of the other sea. Returns null when that is not allowed, else
// { hit, sunk }: sunk is the length of the ship that went down, or 0. A hit shoots again.
export function fire(s, who, i) {
  if (s.phase !== 'play' || s.over || who !== s.turn || !Number.isInteger(i) || i < 0 || i >= SIZE * SIZE || s.shots[who].includes(i)) return null;
  s.shots[who].push(i);
  const ship = s.ships[1 - who].find((x) => x.includes(i));
  if (!ship) { s.turn = 1 - who; return { hit: false, sunk: 0 }; }
  const down = sunk(ship, s.shots[who]);
  if (down && !afloat(s, 1 - who)) { s.over = true; s.winner = who; }
  return { hit: true, sunk: down ? ship.length : 0 };
}

export const pass = (s) => { if (s.phase === 'play' && !s.over) s.turn = 1 - s.turn; };

// One player's sea as a list of marks, one for each square: '' open water nobody shot at, 'miss', 'hit', 'sunk'
// (a square of a ship that has gone down), and, only when `own` is set, 'ship' (a square not hit yet).
export function sea(s, owner, own) {
  const shots = s.shots[1 - owner], out = Array(SIZE * SIZE).fill('');
  for (const sq of shots) out[sq] = 'miss';
  for (const ship of s.ships[owner]) {
    const down = sunk(ship, shots);
    for (const sq of ship) out[sq] = down ? 'sunk' : shots.includes(sq) ? 'hit' : own ? 'ship' : '';
  }
  return out;
}
