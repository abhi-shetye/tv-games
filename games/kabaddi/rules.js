// Kabaddi: two teams on a court with a line across the middle. The teams raid in turn. The raider crosses the
// line, touches defenders and must be home before the breath is gone: then everyone touched is out, a point each.
// Defenders grab; a raider held in their half until the breath is gone is out, a point for them.
// The field is 16 wide and 9 high. No DOM and no timers, so Node can test it (test/v9-d.test.js).
import { body, steer, walk, keepIn, apart, gap } from '../../kit/field.js';
import { edgeOf, membersOf, teamOrder } from '../../kit/teams.js';

export const COURT = [1.5, 1.3, 14.5, 8.7]; // units: the court as [x0, y0, x1, y1]; a bench stands at each end
export const LINE = 8; // units: x of the middle line
export const RAIDS = 6; // raids each team makes
export const BREATH = 9; // seconds one raid may last
export const GAP = 1.5; // seconds between two raids
export const HOLD = 0.6; // seconds one press of Grab lasts
export const MISS_WAIT = 1; // seconds a defender waits after a grab that reached nobody; one that reached the raider may be made again at once
export const REACH = 0.4; // units between a defender's edge and the raider's: a grab holds from this far
const TOUCH = 0.08; // units between the edges: closer than this is a touch
const RAID_SPEED = 4.9, SPEED = 4.6; // units a second: the raider is a little quicker
const HELD = 0.08; // the share of the speed that a held raider keeps
const HOME = 0.15; // units behind the line: a raider this far back is home
const BENCH = 7.25; // units from the line to a bench

export const sizeOf = (players) => (players > 6 ? 0.46 : 0.56); // units: a player's radius, team band and all
const own = (side) => (side ? 1 : -1); // the way a team's own half lies from the line: Cream left, Red right
const inPlay = (s, side) => membersOf(s.sides, side).filter((i) => !s.men[i].out);

// sides: 0 or 1 for each player. The Cream team (0) raids first.
export function newGame(sides, { raids = RAIDS, breath = BREATH, pause = GAP } = {}) {
  const r = sizeOf(sides.length);
  const s = {
    sides, raids, pause, full: breath, t: 0, score: [0, 0], turn: [0, 0],
    bench: [[], []], // each team's players who are out: the first out is the first back
    men: sides.map((side) => body(0, 0, r, { side, edge: edgeOf(sides, side), out: false, touched: false, grabUntil: -9, grabAt: -9, hit: true, pts: 0, raids: 0 })),
    raid: 0, raider: -1, breath, wait: 0, crossed: false, held: false, over: false,
  };
  nextRaid(s);
  s.wait = 0; // the count before the match is the first pause
  return s;
}

// The other team raids, and its players take turns: the next one who is not out (and not away, if there is a choice).
function nextRaid(s, away = () => false) {
  const side = s.raid % 2, team = membersOf(s.sides, side);
  const inTurn = team.map((_, k) => team[(s.turn[side] + k) % team.length]).filter((i) => !s.men[i].out);
  s.raider = inTurn.find((i) => !away(i)) ?? inTurn[0];
  s.turn[side] = (team.indexOf(s.raider) + 1) % team.length;
  s.raid++;
  s.men[s.raider].raids++;
  Object.assign(s, { breath: s.full, wait: s.pause, crossed: false, held: false });
  const [, y0, , y1] = COURT;
  for (const m of s.men) Object.assign(m, { vx: 0, vy: 0, touched: false, grabUntil: -9, grabAt: -9, hit: true });
  for (const at of [0, 1]) {
    const deep = at === side ? 5 : 4; // the raider's team waits at the back; the defenders stand in the middle of their half
    const row = inPlay(s, at).filter((i) => i !== s.raider);
    row.forEach((i, k) => Object.assign(s.men[i], { x: LINE + own(at) * deep, y: y0 + ((k + 0.5) * (y1 - y0)) / row.length }));
    s.bench[at].forEach((i, k) => Object.assign(s.men[i], { x: LINE + own(at) * BENCH, y: y0 + 0.7 + k * 1.3 }));
  }
  Object.assign(s.men[s.raider], { x: LINE + own(side) * 1.2, y: (y0 + y1) / 2 });
}

// What a player is doing in this raid: 'raid', 'defend', 'wait' (the raider's team-mate) or 'out'.
export function roleOf(s, who) {
  const m = s.men[who];
  return m.out ? 'out' : who === s.raider ? 'raid' : m.side === s.men[s.raider].side ? 'wait' : 'defend';
}

// How many defenders must hold the raider at once: two, or one when the team has two or fewer left.
export const needOf = (s) => (inPlay(s, 1 - s.men[s.raider].side).length <= 2 ? 1 : 2);

// The stick of a player: x and y from -1 to 1. False for anything else.
export const move = (s, who, x, y) => steer(s.men[who], x, y);

// A defender's Grab: the arms are out for HOLD seconds. Keep pressing to keep hold of the raider. False when it
// cannot be: not a defender in this raid, out, between raids, or too soon after a grab that reached nobody.
export function grab(s, who) {
  const m = s.men[who];
  if (!m || s.over || s.wait > 0 || roleOf(s, who) !== 'defend' || s.t < m.grabAt) return false;
  m.grabUntil = s.t + HOLD;
  m.grabAt = m.grabUntil + MISS_WAIT; // step() takes the wait away as soon as the grab reaches the raider
  m.hit = false;
  return true;
}

// Is this defender's grab on the raider now?
export const holds = (s, who) => roleOf(s, who) === 'defend' && s.men[who].grabUntil > s.t && gap(s.men[who], s.men[s.raider]) < REACH;

// One step. away(who) says whose phone is away: such a player is passed over as the next raider.
// Returns { touched: [who, ...], missed: [who, ...] (their grab ended and reached nobody), began: a raid has
// just started, end: null or how the raid ended }.
// end: { kind: 'home' | 'caught' | 'empty', raider, side, out: [who, ...], points: [cream, red], wiped: side or -1 }.
export function step(s, dt, away) {
  const ev = { touched: [], missed: [], began: false, end: null };
  if (s.over) return ev;
  s.t += dt;
  if (s.wait > 0) { s.wait -= dt; ev.began = s.wait <= 0; return ev; }
  const R = s.men[s.raider], them = 1 - R.side, defenders = inPlay(s, them);
  const holders = defenders.filter((i) => holds(s, i));
  for (const i of holders) Object.assign(s.men[i], { hit: true, grabAt: 0 }); // it reached: no wait before the next press
  for (const i of defenders) if (!s.men[i].hit && s.men[i].grabUntil <= s.t) { s.men[i].hit = true; ev.missed.push(i); }
  s.held = s.crossed && holders.length >= needOf(s);
  const live = s.men.filter((m) => !m.out), [x0, y0, x1, y1] = COURT;
  for (const m of live) walk(m, dt, (m === R ? RAID_SPEED * (s.held ? HELD : 1) : SPEED) * m.edge);
  live.forEach((a, k) => { for (const b of live.slice(k + 1)) apart(a, b, !s.held ? 0.5 : a === R ? 0 : b === R ? 1 : 0.5); }); // nobody pushes a held raider along
  for (const m of live) { // only the raider may cross the line
    if (m === R) keepIn(m, x0, y0, x1, y1);
    else if (m.side) keepIn(m, LINE, y0, x1, y1);
    else keepIn(m, x0, y0, LINE, y1);
  }
  const depth = (R.x - LINE) * own(them); // how far the raider is into the other half
  if (depth > 0) s.crossed = true;
  if (s.crossed) {
    for (const i of defenders) {
      const m = s.men[i];
      if (!m.touched && (gap(m, R) < TOUCH || holders.includes(i))) { m.touched = true; ev.touched.push(i); } // a grab that holds is a touch too
    }
  }
  s.breath -= dt;
  if (s.crossed && depth < -HOME) ev.end = endRaid(s, 'home', holders, away);
  else if (s.breath <= 0) ev.end = endRaid(s, depth > 0 ? 'caught' : s.crossed ? 'home' : 'empty', holders, away);
  return ev;
}

function endRaid(s, kind, holders, away) {
  const R = s.men[s.raider], us = R.side, them = 1 - us;
  const end = { kind, raider: s.raider, side: us, out: [], points: [0, 0], wiped: -1 };
  if (kind === 'home') {
    end.out = inPlay(s, them).filter((i) => s.men[i].touched);
    end.points[us] = end.out.length;
    R.pts += end.out.length;
  } else if (kind === 'caught') {
    end.out = [s.raider];
    end.points[them] = 1;
    for (const i of holders) s.men[i].pts++; // everyone who held the raider at the end has a point to their name
  }
  for (const i of end.out) { s.men[i].out = true; s.bench[s.sides[i]].push(i); }
  for (const side of [0, 1]) {
    if (inPlay(s, side).length) continue;
    end.wiped = side; // nobody left: 2 points to the others, and the team comes back whole
    end.points[1 - side] += 2;
    for (const i of s.bench[side].splice(0)) s.men[i].out = false;
  }
  for (const side of [0, 1]) { // each point brings one of the scoring team's players back
    s.score[side] += end.points[side];
    for (const i of s.bench[side].splice(0, end.points[side])) s.men[i].out = false;
  }
  if (s.raid >= s.raids * 2) s.over = true; else nextRaid(s, away);
  return end;
}

// The order of the match as groups of players: the team with more points, then the other; level is one group.
export const order = (s) => teamOrder(s.sides.map((_, i) => i), s.sides, s.score);
