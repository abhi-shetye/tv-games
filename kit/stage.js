// What the action games share on the TV: a loop with a fixed step, a canvas that matches its box, and the
// players' pieces drawn on a canvas.
import { tokenInfo, initialOf } from './pieces.js';

export const STEP = 1 / 60;
export const CREAM = '#f6efdd', INK = '#1c1a16', VERMILION = '#c8391f', PRINT = '#d9cdaa', WOOD = '#b89468', SHADOW = 'rgba(14, 36, 28, .5)';
export const FONT = '"Alfa Slab One", Georgia, serif';

// step() runs 60 times a second whatever the screen's frame rate; draw() runs once a frame. Returns stop().
export function loop(step, draw) {
  let raf = 0, last = performance.now(), owed = 0, stopped = false;
  function frame(now) {
    if (stopped) return;
    owed += Math.min(0.1, Math.max(0, now - last) / 1000); // a stalled tab does not come back with a burst
    last = now;
    while (owed >= STEP && !stopped) { step(); owed -= STEP; }
    if (!stopped) { draw(); raf = requestAnimationFrame(frame); }
  }
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

// Match the canvas's pixels to its size on screen. The pixel ratio is capped at 1.5 to spare the TV's chip.
// Returns [width, height] in canvas pixels.
export function fit(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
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

// A player's piece at (x, y) with radius r: the colour, the shape (disc or tile) and the initial, as on every screen.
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
  g.fillText(initialOf(p.name), x, y + r * 0.05);
  g.restore();
}
