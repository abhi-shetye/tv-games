// Gully Cricket on the TV: a pitch seen from the side. The TV bowls from the right, and everyone bats the same
// ball at once: swing as it reaches the bat. The batters stand in a row under the pitch with what they made.
import { QUICK, namesText } from '../../kit/pieces.js';
import { rounds, inside, drawToken, STEP, CREAM, INK, WOOD, PRINT, HOT, FONT } from '../../kit/stage.js';
import * as R from './rules.js';

const BALLS = QUICK ? 3 : R.BALLS, RUN_UP = QUICK ? 0.4 : R.RUN_UP, SHOW = QUICK ? 0.5 : R.SHOW; // QUICK: three balls, close together
// The picture, in units of a field 16 wide and 9 high.
const GROUND = 4.6; // from the top to the pitch
const HAND_X = 14.6, BAT_X = 3.6, STUMPS_X = 2.3; // from the left: where the ball leaves the hand, the bat, the stumps
const HAND_UP = 2.2; // the ball leaves the hand this far above the pitch
const RISE = [1.9, 0.7]; // how far above the pitch the ball is at the bat: a wide one clears the stumps, the other hits them
const STUMP = 1.3; // the height of the stumps
const BALL = 0.28; // the ball's radius
const ROW = 7; // from the top to the middle of the batters' pieces
const BEHIND = 1 + (BAT_X - STUMPS_X) / (HAND_X - BAT_X); // how far on its way the ball is when it is at the stumps
const HIT_WORDS = { 6: 'a six', 4: 'a four', 2: 'two', 1: 'one' };
const SHORT = { caught: 'Out', bowled: 'Out', miss: 'Miss', left: '' }; // over a piece: what its batter made of the ball

export default function start(ctx) {
  const P = ctx.players;
  const seat = (id) => P.findIndex((p) => p.id === id);
  const names = (list) => (list.length > 3 ? `${list.length} players` : namesText(list.map((who) => P[who].name)));
  const runsText = (n) => `${n} ${n === 1 ? 'run' : 'runs'}`;
  let s = null;

  const ballLine = () => `Ball ${s.n} of ${s.balls}. ${s.ball.stumps ? 'It is on the stumps: swing, or you are bowled.' : 'It is wide of the stumps: swing, or leave it.'}`;
  // What the ball came to: the best hit and who made it, then who lost a wicket.
  function summary() {
    const best = Math.max(0, ...s.bats.map((b) => (typeof b.last === 'number' ? b.last : 0)));
    const which = (test) => s.bats.flatMap((b, who) => (test(b.last) ? [who] : []));
    const hitters = which((last) => last === best), outs = which((last) => last === 'caught' || last === 'bowled');
    return [best ? `${names(hitters)} ${hitters.length > 1 ? 'hit' : 'hits'} ${HIT_WORDS[best]}.` : 'Nobody scores.',
      outs.length ? `${names(outs)} ${outs.length > 1 ? 'are' : 'is'} out.` : ''].filter(Boolean).join(' ');
  }

  const run = rounds(ctx, {
    label: 'The pitch from the side, with the ball, the bat and the stumps. Under it the batters in a row, each with their runs. The line above says what is happening.',
    rounds: 1,
    get go() { return ballLine(); },
    out: (id) => !!s && !s.bats[seat(id)]?.in,
    tally: (id) => runsText(s?.bats[seat(id)]?.runs ?? 0),
    stats: (p) => { const b = s.bats[seat(p.id)]; return { Runs: b.runs, Wickets: b.wkts, Sixes: b.sixes }; },
    view: (id) => { const b = s?.bats[seat(id)]; return b ? { runs: b.runs, left: R.WICKETS - b.wkts, last: b.last, n: s.n, balls: s.balls, stumps: s.ball.stumps } : {}; },
    begin() { s = R.newMatch(P.length, BALLS, RUN_UP, SHOW); },
    step() {
      const e = R.step(s, STEP);
      if (e.bowled) ctx.sound.play('tick');
      if (e.judged) {
        run.say.textContent = summary();
        if (s.bats.some((b) => b.last === 'bowled')) ctx.sound.play('out');
        P.forEach((p, who) => run.tell(p.id, s.bats[who].last === 'bowled' ? { buzz: 200 } : undefined));
        run.paintHud();
      }
      if (e.next) { run.say.textContent = ballLine(); run.tellAll(); }
      return R.over(s) ? R.order(s).map((group) => group.map((who) => P[who].id)) : null;
    },
    draw(g, w, hgt) {
      if (!s) return;
      const box = inside(w, hgt, 16 / 9), u = box.w / 16, n = P.length;
      const X = (v) => box.x + v * u, Y = (v) => box.y + v * u;
      const edge = Math.max(1.5, u * 0.04);
      const words = (text, x, y, size, fill, wide) => { // printed words: an ink edge keeps them clear of the felt
        g.font = `${size}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = Math.max(2, size * 0.16);
        g.lineJoin = 'round';
        g.strokeStyle = INK;
        g.fillStyle = fill;
        g.strokeText(text, x, y, wide);
        g.fillText(text, x, y, wide);
      };

      // The pitch, the bat (the ball is to be hit as it gets there) and the stumps.
      g.lineWidth = edge;
      g.strokeStyle = INK;
      g.fillStyle = PRINT;
      g.fillRect(X(0.6), Y(GROUND), 14.8 * u, 0.25 * u);
      g.strokeRect(X(0.6), Y(GROUND), 14.8 * u, 0.25 * u);
      g.fillStyle = INK;
      g.fillRect(X(BAT_X) - 0.06 * u, Y(GROUND - 2.4), 0.12 * u, 0.9 * u); // the bat's handle
      g.fillStyle = WOOD;
      g.fillRect(X(BAT_X) - 0.18 * u, Y(GROUND - 1.5), 0.36 * u, 1.5 * u);
      g.strokeRect(X(BAT_X) - 0.18 * u, Y(GROUND - 1.5), 0.36 * u, 1.5 * u);
      const down = s.stage === 'show' && s.bats.some((b) => b.last === 'bowled'); // somebody was bowled: the bail is off
      g.fillStyle = CREAM;
      for (const dx of [-0.24, 0, 0.24]) {
        g.fillRect(X(STUMPS_X + dx) - 0.05 * u, Y(GROUND - STUMP), 0.1 * u, STUMP * u);
        g.strokeRect(X(STUMPS_X + dx) - 0.05 * u, Y(GROUND - STUMP), 0.1 * u, STUMP * u);
      }
      g.fillStyle = WOOD;
      g.fillRect(X(STUMPS_X - 0.32), Y(GROUND - STUMP - (down ? 0.55 : 0.12)), 0.64 * u, 0.12 * u);
      g.strokeRect(X(STUMPS_X - 0.32), Y(GROUND - STUMP - (down ? 0.55 : 0.12)), 0.64 * u, 0.12 * u);
      if (s.ball.stumps) { // the mark: a ring round the stumps, and the words
        g.strokeStyle = HOT;
        g.lineWidth = 0.1 * u;
        g.beginPath(); g.arc(X(STUMPS_X), Y(GROUND - STUMP / 2), 1.05 * u, 0, Math.PI * 2); g.stroke();
      }
      words(s.ball.stumps ? 'On the stumps' : 'Wide', X(2.9), Y(1.5), 0.5 * u, s.ball.stumps ? HOT : CREAM);
      words(`Ball ${s.n} of ${s.balls}`, X(8), Y(0.7), 0.5 * u, CREAM);

      // The ball: in the hand while the bowler runs up (the ring closes as it comes), then on its way.
      const way = s.stage === 'run' ? 0 : Math.min(R.where(s.ball, s.tau), s.ball.stumps ? BEHIND : 9);
      const bx = HAND_X - way * (HAND_X - BAT_X);
      const up = way < R.PITCH ? HAND_UP * (1 - (way / R.PITCH) ** 2) : (RISE[s.ball.stumps ? 1 : 0] * (way - R.PITCH)) / (1 - R.PITCH);
      g.lineWidth = edge;
      if (s.stage === 'run') {
        g.strokeStyle = CREAM;
        g.beginPath(); g.arc(X(bx), Y(GROUND - BALL - up), (BALL + 0.15 + (0.9 * s.left) / s.runUp) * u, 0, Math.PI * 2); g.stroke();
      }
      if (bx > 0.6 + BALL && (s.stage !== 'show' || s.ball.stumps)) {
        g.strokeStyle = INK;
        g.fillStyle = HOT;
        g.beginPath(); g.arc(X(bx), Y(GROUND - BALL - up), BALL * u, 0, Math.PI * 2); g.fill(); g.stroke();
      }

      // The batters: over each piece what it made of this ball, under it the runs and the wickets it has left.
      const gap = Math.min(15 / n, 2.2), x0 = 8 - (gap * n) / 2, r = Math.min(0.6, gap * 0.4) * u, size = Math.min(0.5, gap * 0.42) * u;
      P.forEach((p, who) => {
        const b = s.bats[who], x = X(x0 + (who + 0.5) * gap), last = b.last;
        drawToken(g, p, x, Y(ROW), r, b.in ? (p.away ? 0.5 : 1) : 0.4);
        const made = typeof last === 'number' ? String(last) : !b.in ? 'Out' : SHORT[last] ?? '';
        if (made) words(made, x, Y(ROW) - r - size * 0.75, size, made === 'Out' ? HOT : CREAM, gap * u * 0.95);
        words(String(b.runs), x, Y(ROW) + r + size * 0.75, size, CREAM, gap * u * 0.95);
        g.lineWidth = Math.max(1, u * 0.02);
        g.fillStyle = CREAM;
        for (let k = 0; k < R.WICKETS - b.wkts; k++) { // a little stump for each wicket left
          g.fillRect(x + (k - 1) * size * 0.4 - size * 0.08, Y(ROW) + r + size * 1.45, size * 0.16, size * 0.6);
          g.strokeRect(x + (k - 1) * size * 0.4 - size * 0.08, Y(ROW) + r + size * 1.45, size * 0.16, size * 0.6);
        }
      });
    },
  });

  ctx.onInput((id, msg) => {
    if (!s || !msg || typeof msg !== 'object' || msg.a !== 1 || run.phase !== 'play') return;
    const made = R.swing(s, seat(id));
    if (made === null) return;
    if (made !== 'miss') ctx.sound.play(made === 'caught' ? 'out' : 'bump');
    run.tell(id, made === 'caught' ? { buzz: 200 } : made === 6 ? { buzz: 120 } : undefined);
    run.paintHud();
  });

  return { sync: run.sync, stop: run.stop };
}
