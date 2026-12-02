/**
 * Tiny stroke recogniser for Doodle Noel. One stroke in, one symbol (or null) out.
 * Pure geometry, no model: straightness, direction, how much the stroke turns, and which way it bows.
 *
 *   h     horizontal line  ─
 *   v     vertical line    |
 *   u     curve, bowl      ∪  (also accepts a V)
 *   n     curve, arch      ∩  (also accepts a ^)
 *   star  five-point star, one stroke
 */
export type Sym = 'h' | 'v' | 'u' | 'n' | 'star';
export const SYMS: Sym[] = ['h', 'v', 'u', 'n', 'star'];

export interface Pt { x: number; y: number }

const N = 48;

function pathLen(p: Pt[]): number {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  return l;
}

/** Resample to n points evenly spaced along the stroke. */
function resample(p: Pt[], n: number): Pt[] {
  const step = pathLen(p) / (n - 1);
  const out: Pt[] = [{ ...p[0] }];
  let acc = 0;
  const pts = p.map((q) => ({ ...q }));
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc + d >= step && d > 0) {
      const t = (step - acc) / d;
      const q = { x: pts[i - 1].x + t * (pts[i].x - pts[i - 1].x), y: pts[i - 1].y + t * (pts[i].y - pts[i - 1].y) };
      out.push(q);
      pts.splice(i, 0, q);
      acc = 0;
    } else acc += d;
  }
  while (out.length < n) out.push({ ...p[p.length - 1] });
  return out.slice(0, n);
}

/** A couple of [1 2 1] passes to take the hand-shake out (ends stay put). */
function smooth(p: Pt[]): Pt[] {
  let q = p;
  for (let pass = 0; pass < 3; pass++) {
    q = q.map((c, i) => (i === 0 || i === q.length - 1 ? c : { x: (q[i - 1].x + 2 * c.x + q[i + 1].x) / 4, y: (q[i - 1].y + 2 * c.y + q[i + 1].y) / 4 }));
  }
  return q;
}

/** Minimum stroke length (px) before we try to read it. */
export const MIN_STROKE = 40;

export function recognise(raw: Pt[]): Sym | null {
  if (raw.length < 2) return null;
  if (pathLen(raw) < MIN_STROKE) return null;
  const p = smooth(resample(raw, N));
  const a = p[0], b = p[N - 1];
  const dx = b.x - a.x, dy = b.y - a.y;
  const chord = Math.hypot(dx, dy);
  const straight = chord / pathLen(p);

  // turning: total absolute turn, and how many sharp corners
  let turn = 0, corners = 0;
  const ang: number[] = [];
  for (let i = 1; i < N; i++) ang.push(Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x));
  for (let i = 1; i < ang.length; i++) {
    let d = ang[i] - ang[i - 1];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    turn += Math.abs(d);
  }
  // corners: direction change over a short window
  const W = 3;
  let inCorner = false;
  for (let i = W; i < ang.length - W; i++) {
    let d = ang[i + W - 1] - ang[i - W];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const sharp = Math.abs(d) > (100 * Math.PI) / 180;
    if (sharp && !inCorner) corners++;
    inCorner = sharp;
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const q of p) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
  const bw = maxX - minX, bh = maxY - minY, size = Math.max(bw, bh);

  // star: lots of turning with several sharp points, roughly as wide as tall
  if (corners >= 3 && turn > 2.6 * Math.PI && Math.min(bw, bh) > 0.45 * size) return 'star';

  // straight line
  if (straight > 0.88) {
    if (Math.abs(dx) > Math.abs(dy) * 1.6) return 'h';
    if (Math.abs(dy) > Math.abs(dx) * 1.6) return 'v';
    return null; // diagonal: not a symbol
  }

  // curve / V: mostly sideways, bowing up or down from the line between its ends
  if (turn < 2 * Math.PI && bw > bh * 0.5 && Math.abs(dx) > Math.abs(dy)) {
    const mid = p[N >> 1];
    const midDeepest = p.reduce((m, q) => Math.max(m, q.y), -Infinity);
    const midHighest = p.reduce((m, q) => Math.min(m, q.y), Infinity);
    const endY = (a.y + b.y) / 2;
    const sag = mid.y - endY;
    if (Math.abs(sag) < 0.15 * Math.abs(dx)) return null;
    if (sag > 0 && midDeepest - Math.max(a.y, b.y) > 0.12 * bw) return 'u';
    if (sag < 0 && Math.min(a.y, b.y) - midHighest > 0.12 * bw) return 'n';
  }
  return null;
}
