// What the action games share on the TV: a loop with a fixed step, a canvas that matches its box, and the
// players' pieces drawn on a canvas.
import { h, token, tokenInfo, faceOf, namesText } from './pieces.js';
import { addPoints, rankBy, statsFor } from './rules.js';
import { TEAMS } from './teams.js';

export const STEP = 1 / 60;
export const CREAM = '#f6efdd', INK = '#1c1a16', VERMILION = '#c8391f', PRINT = '#d9cdaa', WOOD = '#b89468', SHADOW = 'rgba(14, 36, 28, .5)';
export const HOT = '#f0745a'; // the accent as it is on the felt (--accent on the TV, in kit/ui.css)
export const FONT = '"Alfa Slab One", Georgia, serif';

// Canvas pixels for one CSS pixel, at most. loop() lowers it on a screen that cannot keep up.
let sharp = 1.5;

// step() runs 60 times a second whatever the screen's frame rate; draw() runs once a frame. Returns stop().
// A TV that draws under 40 frames a second for two seconds running gets a canvas with fewer pixels: one step
// less each time, down to one canvas pixel for one CSS pixel. A late picture is worse than a soft one.
// ponytail: a 30 Hz screen ends at 1 too, without a gain; compare the rate before and after a step if that shows.
export function loop(step, draw) {
  let raf = 0, last = performance.now(), owed = 0, stopped = false, frames = 0, since = last, slow = 0;
  function frame(now) {
    if (stopped) return;
    if (now - last > 250) { frames = 0; since = now; slow = 0; } // the page stood still (a hidden tab): that is not a slow TV
    else if (++frames && now - since >= 1000) {
      slow = frames < 40 ? slow + 1 : 0;
      if (slow >= 2 && sharp > 1) { sharp -= 0.25; slow = 0; }
      frames = 0;
      since = now;
    }
    owed += Math.min(0.1, Math.max(0, now - last) / 1000); // a stalled tab does not come back with a burst
    last = now;
    while (owed >= STEP && !stopped) { step(); owed -= STEP; }
    if (!stopped) { draw(); raf = requestAnimationFrame(frame); }
  }
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

// Match the canvas's pixels to its size on screen. The pixel ratio is capped at 1.5 to spare the TV's chip, and
// lower on a TV that draws slowly (see loop).
// Returns [width, height] in canvas pixels.
export function fit(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, sharp);
  const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), hgt = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; }
  return [w, hgt];
}

// The largest box of the given shape (width / height) that fits a w x h canvas, centred: { x, y, w, h, u }.
// u is the box's width in pixels, so a game can keep its own units.
export function inside(w, hgt, shape) {
  const bw = Math.min(w, hgt * shape), bh = bw / shape;
  return { x: (w - bw) / 2, y: (hgt - bh) / 2, w: bw, h: bh, u: bw };
}

// A player's piece at (x, y) with radius r: the colour, the shape (disc or tile) and the face or initial, as on every screen.
export function drawToken(g, p, x, y, r, alpha = 1) {
  const { hex, shape } = tokenInfo(p.token);
  g.save();
  g.globalAlpha = alpha;
  g.lineWidth = Math.max(1.5, r * 0.1);
  g.strokeStyle = CREAM;
  g.fillStyle = hex;
  g.beginPath();
  if (shape === 'disc') g.arc(x, y, r, 0, Math.PI * 2);
  else g.roundRect(x - r, y - r, r * 2, r * 2, r * 0.3);
  g.fill();
  g.stroke();
  g.fillStyle = CREAM;
  g.beginPath();
  if (shape === 'disc') g.arc(x, y, r * 0.6, 0, Math.PI * 2);
  else g.rect(x - r * 0.55, y - r * 0.55, r * 1.1, r * 1.1);
  g.fill();
  g.fillStyle = INK;
  g.font = `${r * 0.8}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(faceOf(p.token, p.name), x, y + r * 0.05);
  g.restore();
}

// The band of a player's team, round a piece of radius r at (x, y): cream for side 0, and red with a broken edge
// for side 1, so the teams are told apart by more than colour. The ink under it shows on any ground.
export function drawBand(g, side, x, y, r, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.beginPath();
  g.arc(x, y, r * 1.34, 0, Math.PI * 2);
  g.lineWidth = r * 0.34;
  g.strokeStyle = INK;
  g.stroke();
  g.lineWidth = r * 0.22;
  g.strokeStyle = side ? HOT : CREAM;
  if (side) g.setLineDash([r * 0.5, r * 0.3]);
  g.stroke();
  g.restore();
}

// Sort things into groups, best first: things with the same key share a group. key(thing) is a number, smaller is better.
export function groupsBy(list, key, id = (x) => x.id) {
  const out = [];
  let last = null;
  for (const thing of [...list].sort((a, b) => key(a) - key(b))) {
    if (out.length && key(thing) === last) out[out.length - 1].push(id(thing));
    else out.push([id(thing)]);
    last = key(thing);
  }
  return out;
}

// A game of rounds on the screen the action games share: the players with their points, a line that says what
// is happening, and a canvas. Each round counts 3, 2, 1, then plays until the game says who came where; points
// are n for the best of n players down to 1, and the totals rank the game.
// game: { label, rounds, go, begin(round), step(seconds into the round) -> null or groups of ids best first,
//         draw(g, w, h, phase), view(id) -> what that phone should know, out(id) -> dim this player in the list,
//         tally(id) -> the words beside that player's name in place of the points (a team's score, say),
//         stats(player) -> that player's facts for the results in place of points and rounds won }
// rounds: 1 makes it one match: the lines then leave the round's number out.
// Returns { say, tell(id, extra), tellAll(), phase, sync(id), stop() }.
export function rounds(ctx, game) {
  const P = ctx.players;
  const hud = h('ul', { class: `arena-hud${P.length > 8 ? ' many' : ''}${P.length > 12 ? ' crowd' : ''}`, 'aria-label': 'Points so far' });
  const say = h('p', { class: 'arena-say status', role: 'status' });
  const canvas = h('canvas', { role: 'img', 'aria-label': game.label });
  ctx.root.append(h('div', { class: 'arena' }, hud, say, canvas));
  const g = canvas.getContext('2d');
  const totals = new Map(P.map((p) => [p.id, 0]));
  const won = new Map(totals); // rounds each player came first in, for the results
  let phase = 'count', clock = 0, round = 0, took = '';

  const tell = (id, extra) => ctx.send(id, { phase, round, of: game.rounds, pts: totals.get(id), took, ...game.view?.(id), ...extra });
  const tellAll = () => P.forEach((p) => tell(p.id));
  // In a team game the list is the cream team, then the red team, and every piece wears its team's band.
  const side = (p) => ctx.sides?.[P.indexOf(p)];
  const listed = ctx.sides ? [...P].sort((a, b) => side(a) - side(b)) : P;
  const paintHud = () => hud.replaceChildren(...listed.flatMap((p, i) => [
    ctx.sides && (!i || side(p) !== side(listed[i - 1])) && h('li', { class: 'tag team-head', text: TEAMS[side(p)] }), // the team's name once, over its players: a name beside every player left no room for the names
    h('li', { class: [game.out?.(p.id) && 'out', ctx.sides && `side${side(p)}`].filter(Boolean).join(' ') || null },
      token(p.token, p.name), h('span', { class: 'name', text: p.name }), h('span', { class: 'wins', text: game.tally ? game.tally(p.id) : `${totals.get(p.id)} ${totals.get(p.id) === 1 ? 'pt' : 'pts'}` })),
  ].filter(Boolean)));

  function begin() {
    round++;
    phase = 'count';
    clock = 0;
    game.begin(round);
    say.textContent = game.rounds > 1 ? `Round ${round} of ${game.rounds}. Get ready.` : 'Get ready.';
    paintHud();
    tellAll();
  }

  function finish(order) {
    addPoints(totals, order);
    for (const id of order[0]) won.set(id, won.get(id) + 1);
    const names = order[0].map((id) => P.find((p) => p.id === id)?.name ?? 'Someone');
    // A team game names the team, not its players: the winners are one whole side, or everyone when it is shared.
    const sideOf = (id) => ctx.sides[P.findIndex((p) => p.id === id)], first = ctx.sides && sideOf(order[0][0]);
    const team = !ctx.sides ? null : order.length === 1 ? 'Both teams'
      : order[0].length === ctx.sides.filter((s) => s === first).length && order[0].every((id) => sideOf(id) === first) ? `The ${TEAMS[first]}` : null;
    const drawn = order.length === 1 && P.length > 1; // nobody did better than anybody
    const all = !team && drawn && names.length > 2; // three or more share it: one word, not a list of names
    const many = team ? drawn : names.length > 1 && !all;
    took = team ?? (all ? 'Everyone' : namesText(names));
    phase = 'pause';
    clock = 0;
    say.textContent = game.rounds > 1 ? `${took} ${many ? 'share' : all ? 'shares' : 'takes'} round ${round}.` : drawn ? 'A draw.' : `${took} ${many ? 'win' : 'wins'}.`;
    ctx.sound.play('win');
    paintHud();
    tellAll();
  }

  const stop = loop(() => {
    clock += STEP;
    if (phase === 'count') {
      if (clock < 3) return;
      phase = 'play';
      clock = 0;
      say.textContent = game.go ?? (game.rounds > 1 ? `Round ${round}. Go!` : 'Go!');
      ctx.sound.play('start');
      tellAll();
    } else if (phase === 'play') {
      const order = game.step(clock);
      if (order) finish(order);
    } else if (phase === 'pause' && clock >= 3) {
      if (round < game.rounds) begin();
      else { phase = 'over'; ctx.end(rankBy([...totals]), statsFor(P, game.stats ?? ((p) => ({ Points: totals.get(p.id), 'Rounds won': `${won.get(p.id)} of ${game.rounds}` })))); }
    }
  }, () => {
    const [w, hgt] = fit(canvas);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, hgt);
    game.draw(g, w, hgt, phase);
    if (phase !== 'count') return;
    g.font = `${Math.min(w, hgt) * 0.32}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = Math.max(3, hgt * 0.012);
    g.strokeStyle = INK;
    g.fillStyle = CREAM;
    const n = String(3 - Math.floor(clock));
    g.strokeText(n, w / 2, hgt / 2);
    g.fillText(n, w / 2, hgt / 2);
  });

  begin();
  return { say, tell, tellAll, paintHud, get phase() { return phase; }, sync: (id) => tell(id), stop };
}
