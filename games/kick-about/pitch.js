// What Kick About, Big Ball and Try Line share on the TV: where the pitch sits on the canvas, its chalk lines,
// the score above it, the ball, and the players' pieces in their teams' bands.
import { inside, drawToken, drawBand, CREAM, INK, HOT, FONT } from '../../kit/stage.js';
import { SHORT } from '../../kit/teams.js';
import { W, H } from './rules.js';

export const CHALK = 'rgba(246, 239, 221, .45)';
const TOP = 1.1; // units above the pitch, for the score

// The pitch on a canvas of w by hgt pixels, with `end` units free behind each end line.
// Returns { u: the pixels in a unit, X(x) and Y(y): a place on the pitch in pixels }.
export function layout(w, hgt, end = 0.2) {
  const box = inside(w, hgt, (W + end * 2) / (H + TOP + 0.2)), u = box.w / (W + end * 2);
  return { u, X: (x) => box.x + (end + x) * u, Y: (y) => box.y + (TOP + y) * u };
}

// The chalk: the edge of the pitch and the halfway line. It leaves the chalk as the stroke for more lines.
export function chalk(g, { u, X, Y }) {
  g.setLineDash([]);
  g.strokeStyle = CHALK;
  g.lineWidth = Math.max(2, u * 0.05);
  g.strokeRect(X(0), Y(0), W * u, H * u);
  g.beginPath(); g.moveTo(X(W / 2), Y(0)); g.lineTo(X(W / 2), Y(H)); g.stroke();
}

// Stroke the path just made as a team's own line: cream, or red and broken, on ink (as the band round its players).
export function teamStroke(g, u, side) {
  g.setLineDash([]);
  g.lineWidth = u * 0.2; g.strokeStyle = INK; g.stroke();
  g.lineWidth = u * 0.12; g.strokeStyle = side ? HOT : CREAM;
  if (side) g.setLineDash([u * 0.3, u * 0.2]);
  g.stroke();
  g.setLineDash([]);
}

// The time left as a clock shows it: 2:05.
export function clock(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

// The score above the pitch: each team's band, name and number over its own end, and the clock (or a word) between them.
export function scoreLine(g, { u, X, Y }, score, mid) {
  const y = Y(-TOP / 2);
  drawBand(g, 0, X(0.35), y, u * 0.2);
  drawBand(g, 1, X(W - 0.35), y, u * 0.2);
  g.font = `${u * 0.62}px ${FONT}`;
  g.textBaseline = 'middle';
  g.fillStyle = CREAM;
  g.textAlign = 'left'; g.fillText(`${SHORT[0]} ${score[0]}`, X(0.95), y);
  g.textAlign = 'right'; g.fillText(`${score[1]} ${SHORT[1]}`, X(W - 0.95), y);
  g.textAlign = 'center'; g.fillText(mid, X(W / 2), y);
}

// Every player's piece in its team's band; the middle of the band is the edge of the player's body.
// nose: a mark on the side the player faces. dim(who): that piece is faint. A player who is away is faint too.
export function pieces(g, { u, X, Y }, P, bodies, nose = false, dim = () => false) {
  bodies.forEach((b, who) => {
    const x = X(b.x), y = Y(b.y), r = (b.r * u) / 1.34, alpha = P[who].away || dim(who) ? 0.45 : 1;
    drawBand(g, b.side, x, y, r, alpha);
    drawToken(g, P[who], x, y, r, alpha);
    if (!nose) return;
    g.save();
    g.translate(x, y);
    g.rotate(b.a);
    g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(r * 2.3, 0); g.lineTo(r * 1.64, -r * 0.44); g.lineTo(r * 1.64, r * 0.44); g.closePath();
    g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = Math.max(1, r * 0.1);
    g.fill(); g.stroke();
    g.restore();
  });
}

// A ball { x, y, r }: the one thing on the pitch in the accent.
export function ball(g, { u, X, Y }, b) {
  g.beginPath();
  g.arc(X(b.x), Y(b.y), b.r * u, 0, Math.PI * 2);
  g.fillStyle = HOT; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.05);
  g.fill(); g.stroke();
}
