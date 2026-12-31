// What Flag Dash, Chor Police and Brick Relay share on the TV: where the field sits on the canvas, its chalk
// edge, the score above it, and the runners' pieces in their teams' bands.
import { inside, drawToken, drawBand, CREAM, INK, HOT, FONT } from '../../kit/stage.js';
import { SHORT } from '../../kit/teams.js';
import { W, H } from './rules.js';

export const CHALK = 'rgba(246, 239, 221, .45)';
export const TINT = 'rgba(246, 239, 221, .12)'; // a marked piece of floor: a base, a hideout
const TOP = 1.1, RIM = 0.2; // units: above the field for the score, and free round the field

// The field on a canvas of w by hgt pixels. Returns { u: the pixels in a unit, X(x) and Y(y): a place on the
// field in pixels }.
export function layout(w, hgt) {
  const box = inside(w, hgt, (W + RIM * 2) / (H + TOP + RIM)), u = box.w / (W + RIM * 2);
  return { u, X: (x) => box.x + (RIM + x) * u, Y: (y) => box.y + (TOP + y) * u };
}

// The chalk edge of the field. It leaves the chalk as the stroke for more lines.
export function chalk(g, { u, X, Y }) {
  g.setLineDash([]);
  g.strokeStyle = CHALK;
  g.lineWidth = Math.max(2, u * 0.05);
  g.strokeRect(X(0), Y(0), W * u, H * u);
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

// A block [x0, y0, x1, y1] of the field as flat card with an ink edge.
export function block(g, { u, X, Y }, [x0, y0, x1, y1], fill) {
  g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.05);
  g.beginPath(); g.rect(X(x0), Y(y0), (x1 - x0) * u, (y1 - y0) * u);
  g.fill(); g.stroke();
}

// The time left as a clock shows it: 2:05.
export function clock(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

// The score above the field: each team's band, name and number over its own end, and the clock (or a word) between them.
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

// One runner's piece in its team's band; the middle of the band is the edge of the runner's body.
// Returns the piece's radius in pixels, for what the game draws on it.
export function piece(g, { u, X, Y }, p, b, alpha = 1) {
  const r = (b.r * u) / 1.34;
  drawBand(g, b.side, X(b.x), Y(b.y), r, alpha);
  drawToken(g, p, X(b.x), Y(b.y), r, alpha);
  return r;
}
