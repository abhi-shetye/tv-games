// Chalk Circuit on the TV: a circuit chalked onto the felt, seen whole from above. A cup is three races.
// The rules live in rules.js; this file checks what the phones send, runs the steps, draws and makes the noise.
import { h, faceOf, patch, places, rosterRow, tokenInfo } from '../../kit/pieces.js';
import { statsFor } from '../../kit/rules.js';
import { drawBand } from '../../kit/stage.js';
import { SHORT, matesOf } from '../../kit/teams.js';
import { BOX, LAPS, RACES, STEP, TUNE, autoSteer, createCup, cupRanking, lapOf, stepCup, teamPoints, teamRanking, useItem } from './rules.js';
import { TRACKS } from './tracks.js';

const CREAM = '#f6efdd', INK = '#1c1a16', VERMILION = '#c8391f', PRINT = '#d9cdaa', CORK = '#b89468';
const SHADOW = 'rgba(14, 36, 28, .5)', BOARD = 'rgba(14, 36, 28, .88)';
const DISPLAY = '"Alfa Slab One", Georgia, serif', BODY = '"Atkinson Hyperlegible", "Segoe UI", sans-serif';
const VIEW_STEPS = 15; // a phone hears how it stands at most 4 times a second
// tv.html?autodrive: the cars steer themselves, so you can watch a track you edited without a phone in each hand.
const AUTO = new URLSearchParams(location.search).has('autodrive');

export default function start(ctx) {
  const cup = createCup(ctx.players.map((p) => p.id), TRACKS);
  const byId = new Map(ctx.players.map((p) => [p.id, cup.cars.find((c) => c.id === p.id)]));
  const sides = ctx.sides; // null: everyone for themselves. In teams the racing is the same; only the cup points are the team's
  const teamText = (car) => String(+teamPoints(cup, sides)[car.side].toFixed(2)); // a team's cup points: an average, so "7.5" or "6.67"
  for (const p of ctx.players) {
    const letters = [...p.name], seat = ctx.players.indexOf(p);
    Object.assign(byId.get(p.id), {
      side: sides?.[seat], mates: sides && matesOf(ctx.players, sides, seat),
      p, name: p.name, initial: faceOf(p.token, p.name), ...tokenInfo(p.token), sent: '', buzzAt: -9,
      short: letters.length > 10 ? `${letters.slice(0, 9).join('')}\u2026` : p.name, // the name beside the grid
    });
  }

  const say = h('p', { class: 'race-say status', role: 'status' });
  const clock = h('p', { class: 'clock', 'aria-hidden': 'true' });
  const list = h('ol', { class: 'roster race-list', 'aria-label': 'Standings' });
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The race track from above. The line above it and the standings say what is happening.' });
  ctx.root.append(h('div', { class: 'race' }, h('div', { class: 'game-head race-head' }, say, clock), canvas, list));
  const g = canvas.getContext('2d');
  const road = document.createElement('canvas'); // the road is painted once and copied every frame
  let roadKey = '', steps = 0, bumpAt = -9, counted = 0;

  const track = () => cup.tracks[cup.race];
  const raceName = () => `Race ${cup.race + 1} of ${RACES}: ${track().name}.`;

  // ---------- what each phone is told ----------

  const viewOf = (car) => ({
    phase: cup.phase, race: cup.race + 1, races: RACES, track: track().name, lap: lapOf(cup, car), laps: LAPS,
    place: car.place, of: cup.cars.length, item: car.item, wrong: car.wrong, off: car.off,
    finished: car.done != null, closing: cup.closing != null, points: car.got, total: car.pts,
    ...(sides && { side: car.side, mates: car.mates, team: teamText(car) }),
  });
  function tell(car, extra) {
    const view = viewOf(car);
    car.sent = JSON.stringify(view);
    ctx.send(car.id, { ...view, ...extra });
  }
  const tellAll = () => cup.cars.forEach((car) => tell(car));
  function buzz(car, ms, gap = 0) {
    if (cup.t - car.buzzAt < gap) return;
    car.buzzAt = cup.t;
    tell(car, { buzz: ms });
  }

  function drawList() {
    const racing = cup.phase === 'race', key = cup.order.map((c) => `${c.id}.${lapOf(cup, c)}.${c.done != null}.${c.away}.${c.pts}`).join() + cup.phase;
    patch(list, key, () => cup.order.map((c) => rosterRow(c.p, {
      tag: [sides && SHORT[c.side], cup.phase === 'result' ? `${places(c.place - 1)}, +${c.got}` : c.done != null ? 'Finished' : racing ? `Lap ${lapOf(cup, c)} of ${LAPS}` : ''].filter(Boolean).join(' \u00b7 '),
      pts: sides ? teamText(c) : c.pts,
    })));
  }

  // ---------- input from the phones (untrusted: check everything) ----------

  ctx.onInput((id, msg) => {
    const car = byId.get(id);
    if (!car || !msg || typeof msg !== 'object') return;
    if (Number.isFinite(msg.x)) car.turn = Math.max(-1, Math.min(1, msg.x));
    if (msg.b === 0 || msg.b === 1) car.brake = msg.b === 1;
    if (msg.use === 1) useItem(cup, id); // the rules check that this car is racing and holds an item
  });

  // ---------- one fixed step, then what it caused ----------

  function step() {
    for (const car of cup.cars) {
      car.away = !!car.p.away;
      if (car.away) Object.assign(car, { turn: 0, brake: false }); // a phone that comes back says again what it holds
      if (AUTO) Object.assign(car, autoSteer(track(), car));
    }
    stepCup(cup, STEP);
    if (cup.phase === 'grid' && Math.floor(cup.clock) > counted) { counted = Math.floor(cup.clock); ctx.sound.play('tick'); }
    for (const e of cup.events.splice(0)) happened(e);
    if (++steps % VIEW_STEPS) return;
    for (const car of cup.cars) if (JSON.stringify(viewOf(car)) !== car.sent) tell(car);
    clock.textContent = cup.closing != null ? String(Math.ceil(cup.closing)) : '';
    drawList();
  }

  // For the results: each car's quickest lap. The first lap of a race counts from the grid.
  function timeLap(car) {
    car.best = Math.min(car.best ?? Infinity, cup.t - car.lapAt);
    car.lapAt = cup.t;
  }

  function happened(e) {
    const car = byId.get(e.id);
    switch (e.e) {
      case 'go': for (const c of cup.cars) c.lapAt = 0; say.textContent = `${raceName()} ${LAPS} laps. Go!`; ctx.sound.play('start'); tellAll(); break;
      case 'grid': counted = 0; say.textContent = `${raceName()} Get ready.`; tellAll(); drawList(); break;
      case 'bump':
        if (cup.t - bumpAt > 0.08) { bumpAt = cup.t; ctx.sound.play('bump'); }
        for (const id of e.ids) buzz(byId.get(id), 30, 0.25);
        break;
      case 'pick': ctx.sound.play('pickup'); buzz(car, 60); break;
      case 'use': ctx.sound.play(e.item === 'spring' ? 'burst' : 'tick'); tell(car); break;
      case 'skid': ctx.sound.play('skid'); buzz(car, 200); break;
      case 'back': buzz(car, 120); break;
      case 'lap': timeLap(car); if (car.place === 1) say.textContent = `${car.name} leads into lap ${e.lap} of ${LAPS}.`; break;
      case 'finish': timeLap(car); buzz(car, 300); break;
      case 'closing': say.textContent = `${car.name} wins the race! ${TUNE.close} seconds for the rest.`; ctx.sound.play('win'); break;
      case 'raceEnd':
        car.wins = (car.wins ?? 0) + 1;
        say.textContent = `${car.name} wins race ${cup.race + 1} of ${RACES}. ${cup.race + 1 < RACES ? `Next: ${cup.tracks[cup.race + 1].name}.` : 'That is the cup.'}`;
        clock.textContent = '';
        tellAll();
        drawList();
        break;
      case 'over': stopped = true; ctx.end(sides ? teamRanking(cup, sides) : cupRanking(cup), statsFor(cup.cars, (c) => ({
        ...(sides ? { 'Team points': teamText(c), 'Own points': c.pts } : { 'Cup points': c.pts, 'Races won': c.wins ?? 0 }),
        'Best lap': c.best ? `${c.best.toFixed(1)} s` : '-',
      }))); break;
    }
  }

  // ---------- drawing ----------

  function circle(x, y, r) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
  }
  function box(c, x, y, w, hgt, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, hgt, r); else c.rect(x, y, w, hgt);
  }

  // The road, its start line and its chalk marks. `set` puts the 1600 x 840 box onto the canvas.
  function paintRoad(set) {
    const t = track(), c = road.getContext('2d');
    road.width = canvas.width;
    road.height = canvas.height;
    const line = (dx, dy) => {
      c.beginPath();
      c.moveTo(t.xs[0] + dx, t.ys[0] + dy);
      for (let j = 1; j < t.n; j++) c.lineTo(t.xs[j] + dx, t.ys[j] + dy);
      c.closePath();
      c.stroke();
    };
    c.setTransform(...set);
    c.lineJoin = 'round';
    c.lineWidth = t.half * 2;
    c.strokeStyle = SHADOW; line(0, 7);
    c.strokeStyle = CREAM; line(0, 0);

    // Chalk is never solid: rub small specks out of it so the felt shows through.
    let seed = 7;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = 'rgba(0, 0, 0, .16)';
    for (let k = 0; k < 1400; k++) {
      const j = Math.floor(rnd() * t.n), side = (rnd() * 2 - 1) * t.half, r = 0.8 + rnd() * 1.8;
      c.beginPath();
      c.arc(t.xs[j] - t.ty[j] * side, t.ys[j] + t.tx[j] * side, r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';

    c.strokeStyle = PRINT; // a dashed centre line, and arrows that show which way to drive
    c.lineWidth = 3;
    c.setLineDash([18, 26]);
    line(0, 0);
    c.setLineDash([]);
    c.lineWidth = 5;
    c.lineCap = 'round';
    for (let k = 1; k < 12; k++) {
      const j = Math.round((k / 12) * t.n) % t.n;
      c.save();
      c.translate(t.xs[j], t.ys[j]);
      c.rotate(Math.atan2(t.ty[j], t.tx[j]));
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(-12, side * t.half * 0.55 - 11);
        c.lineTo(0, side * t.half * 0.55);
        c.lineTo(-12, side * t.half * 0.55 + 11);
        c.stroke();
      }
      c.restore();
    }

    c.save(); // the start line: two rows of ink checks
    c.translate(t.xs[0], t.ys[0]);
    c.rotate(Math.atan2(t.ty[0], t.tx[0]));
    const check = t.half / 5;
    c.fillStyle = INK;
    for (let row = 0; row < 2; row++) {
      for (let k = 0; k < 10; k++) if ((k + row) % 2 === 0) c.fillRect(row * check - check, -t.half + k * check, check, check);
    }
    c.restore();
  }

  function drawCar(car) {
    // A car that has finished fades off the track, so it is not in the way of the cars still racing.
    const a = car.a + car.spin, alpha = car.done != null ? 1 - (cup.t - car.done) / 1.5 : car.away ? 0.45 : 1;
    if (alpha <= 0) return;
    g.globalAlpha = alpha;
    g.save();
    g.translate(car.x, car.y);
    g.rotate(a);
    if (car.spring > 0) { // the Spring: chalk streaks behind
      g.strokeStyle = CREAM;
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (const y of [-8, 0, 8]) { g.beginPath(); g.moveTo(-27, y); g.lineTo(-41 - (y ? 0 : 8), y); g.stroke(); }
    }
    g.fillStyle = SHADOW; box(g, -19, -10, 42, 27, 7); g.fill();
    g.fillStyle = INK; // four wheels
    for (const [x, y] of [[-17, -16.5], [6, -16.5], [-17, 10.5], [6, 10.5]]) g.fillRect(x, y, 11, 6);
    g.fillStyle = car.hex; box(g, -21, -13.5, 42, 27, 7); g.fill();
    g.strokeStyle = CREAM; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = 'rgba(28, 26, 22, .55)'; box(g, 10, -9, 6, 18, 2.5); g.fill(); // the windscreen shows the front
    g.restore();

    if (car.cork > 0) { // the Cork bumper: a ring round the car
      g.strokeStyle = INK; g.lineWidth = 8; circle(car.x, car.y, 28); g.stroke();
      g.strokeStyle = CORK; g.lineWidth = 5; g.stroke();
    }
    // The player's piece rides on the roof and stays upright, so its letter can always be read.
    const px = car.x - Math.cos(a) * 5, py = car.y - Math.sin(a) * 5;
    if (sides) drawBand(g, car.side, px, py, 13, alpha); // the team's band round the piece: cream, or red with a broken edge
    g.fillStyle = CREAM;
    if (car.shape === 'disc') { circle(px, py, 11); g.fill(); } else { box(g, px - 10, py - 10, 20, 20, 3); g.fill(); }
    g.fillStyle = INK;
    g.font = `17px ${DISPLAY}`;
    g.fillText(car.initial, px, py + 1);
    g.globalAlpha = 1;
  }

  // During the countdown each name stands beside the grid, on the side of the road that faces the middle of the table.
  // With more than six cars the names become a tangle, so then the standings list is the key to who is who.
  function drawNames() {
    const t = track();
    if (cup.cars.length > 6) return;
    g.font = `700 22px ${BODY}`;
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(246, 239, 221, .55)';
    g.fillStyle = CREAM;
    [...cup.cars].sort((a, b) => b.total - a.total).forEach((car, slot) => {
      const j = car.i, nx = -t.ty[j], ny = t.tx[j];
      const side = (BOX.w / 2 - t.xs[j]) * nx + (BOX.h / 2 - t.ys[j]) * ny >= 0 ? 1 : -1;
      const flat = Math.abs(t.tx[j]) > Math.abs(t.ty[j]); // the grid runs across the screen: stack the names in three rows
      const reach = t.half + 24 + (flat ? (slot % 3) * 26 : 0);
      const x = t.xs[j] + nx * side * reach, y = t.ys[j] + ny * side * reach;
      g.beginPath();
      g.moveTo(t.xs[j] + nx * side * (t.half + 4), t.ys[j] + ny * side * (t.half + 4));
      g.lineTo(x - nx * side * 12, y - ny * side * 12);
      g.stroke();
      g.textAlign = flat ? 'center' : nx * side > 0 ? 'left' : 'right';
      g.fillText(car.short, x, y);
    });
    g.textAlign = 'center';
  }

  function draw() {
    const w = canvas.clientWidth, hgt = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5); // capped: a TV chip has few pixels to spare
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(hgt * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(hgt * ratio);
    }
    if (!canvas.width || !canvas.height) return;
    const scale = Math.min(w / BOX.w, hgt / BOX.h) * ratio;
    const set = [scale, 0, 0, scale, (canvas.width - BOX.w * scale) / 2, (canvas.height - BOX.h * scale) / 2];
    const key = `${cup.race} ${canvas.width} ${canvas.height}`;
    if (key !== roadKey) { roadKey = key; paintRoad(set); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(road, 0, 0);
    g.setTransform(...set);
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    cup.dice.forEach((die, k) => {
      g.save();
      g.translate(die.x, die.y);
      g.rotate(((k * 37) % 50 - 25) / 100);
      if (cup.t < die.at) { // taken: a chalk outline until it comes back
        g.strokeStyle = PRINT; g.lineWidth = 2; g.setLineDash([4, 4]); box(g, -11, -11, 22, 22, 4); g.stroke(); g.setLineDash([]);
      } else {
        g.fillStyle = INK; box(g, -12, -12, 24, 24, 5); g.fill();
        g.fillStyle = CREAM;
        for (const [x, y] of [[-5.5, -5.5], [5.5, 5.5], [0, 0], [5.5, -5.5], [-5.5, 5.5]].slice(0, 2 + (k % 2) * 3)) { circle(x, y, 2.6); g.fill(); }
      }
      g.restore();
    });
    for (const m of cup.marbles) {
      g.fillStyle = VERMILION; circle(m.x, m.y, 7); g.fill();
      g.strokeStyle = CREAM; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = CREAM; circle(m.x - 2.2, m.y - 2.4, 1.8); g.fill();
    }

    for (const car of cup.cars) { // the Magnet: a dashed ink line to the car it pulls toward
      const ahead = cup.order[car.place - 2];
      if (car.magnet <= 0 || !ahead || ahead.done != null) continue;
      g.strokeStyle = INK; g.lineWidth = 3; g.setLineDash([7, 7]);
      g.beginPath(); g.moveTo(car.x, car.y); g.lineTo(ahead.x, ahead.y); g.stroke();
      g.setLineDash([]);
    }
    for (let k = cup.order.length - 1; k >= 0; k--) drawCar(cup.order[k]); // the leader is drawn last, on top

    if (cup.phase === 'grid') {
      drawNames();
      g.fillStyle = BOARD; circle(BOX.w / 2, BOX.h / 2, 96); g.fill();
      g.fillStyle = CREAM;
      g.font = `130px ${DISPLAY}`;
      g.fillText(String(Math.max(1, Math.ceil(TUNE.grid - cup.clock))), BOX.w / 2, BOX.h / 2 + 8);
    }
    if (cup.phase === 'result') { // a slate in the middle of the table names the winner
      const next = cup.tracks[cup.race + 1];
      const top = `${cup.order[0].short} wins race ${cup.race + 1}`, under = next ? `Next: ${next.name}` : 'That is the cup';
      g.font = `56px ${DISPLAY}`;
      const wide = g.measureText(top).width + 110;
      g.fillStyle = BOARD; box(g, (BOX.w - wide) / 2, BOX.h / 2 - 92, wide, 184, 16); g.fill();
      g.fillStyle = CREAM;
      g.fillText(top, BOX.w / 2, BOX.h / 2 - 22);
      g.font = `700 30px ${BODY}`;
      g.fillText(under, BOX.w / 2, BOX.h / 2 + 44);
    }
  }

  // ---------- the loop ----------

  let raf = 0, last = performance.now(), owed = 0, stopped = false;
  function frame(now) {
    if (stopped) return;
    owed += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (owed >= STEP && !stopped) { step(); owed -= STEP; }
    if (!stopped) { draw(); raf = requestAnimationFrame(frame); }
  }

  say.textContent = `${raceName()} Get ready.`;
  drawList();
  tellAll();
  raf = requestAnimationFrame(frame);

  return {
    sync(id) { const car = byId.get(id); if (car) tell(car, { sync: 1 }); }, // sync: 1 asks the phone what it holds
    stop() { stopped = true; cancelAnimationFrame(raf); },
  };
}
