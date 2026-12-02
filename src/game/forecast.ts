/**
 * Snow Forecast (Quan's game): pure logic, no Phaser. The scene draws it, scripts/sim-forecast.mjs bots it.
 *
 * Each study: pick a hypothesis (line or curve), place 6 snow gauges on Dec 1-14, fit your model by dragging
 * its handles, forecast Dec 24 with an error band, then the real days 15-24 are revealed and three elf
 * reviewers score the work.
 */

export type Model = 'line' | 'curve';

export const DAYS = 24;
/** Gauges can only go on the days you have already lived through. */
export const PAST = 14;
export const GAUGES = 6;
/** Days the fit handles sit on (vertical drag only). */
export const HANDLE_DAYS: Record<Model, number[]> = { line: [1, PAST], curve: [1, 7.5, PAST] };
export const BAND_MIN = 1, BAND_MAX = 8;
/** Chart range in cm. */
export const Y_MAX = 40;

export interface Study {
  name: string;
  /** Where the gauges stand, for flavour. */
  place: string;
  model: Model;
  /** True snow depth (cm) on a day. */
  truth: (d: number) => number;
  /** Std-dev of the reading noise (cm). */
  noise: number;
  /** A snowplow dumps snow on this gauge (by placement order, 0-based): its reading is way too high. */
  plowGauge?: number;
}

export const STUDIES: Study[] = [
  { name: 'Study 1', place: 'the S block lawn', model: 'line', truth: (d) => 4 + 0.95 * d, noise: 1.1 },
  { name: 'Study 2', place: 'the car park', model: 'line', truth: (d) => 7 + 0.6 * d, noise: 1.5, plowGauge: 2 },
  { name: 'Study 3', place: 'the riverside', model: 'curve', truth: (d) => 2 + 2.3 * d - 0.078 * d * d, noise: 0.5 },
];

/** Deterministic random (mulberry32) so a run can be replayed in the sim. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function gauss(r: () => number): number {
  const u = Math.max(1e-9, r()), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const clampY = (v: number) => Math.max(0, Math.min(Y_MAX, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

export interface Reading { day: number; cm: number; plow: boolean; excluded: boolean }

/** A gauge reading: truth + noise, or a snowplow pile if it is the unlucky gauge. */
export function read(study: Study, day: number, order: number, r: () => number): Reading {
  const plow = study.plowGauge === order;
  const cm = plow ? study.truth(day) + 11 + r() * 4 : study.truth(day) + gauss(r) * study.noise;
  return { day, cm: round1(clampY(cm)), plow, excluded: false };
}

/** The player's curve through its handles (handle values in cm, at HANDLE_DAYS[model]). */
export function curveAt(model: Model, h: number[], d: number): number {
  const xs = HANDLE_DAYS[model];
  if (model === 'line') return h[0] + ((h[1] - h[0]) * (d - xs[0])) / (xs[1] - xs[0]);
  // Lagrange parabola through the three handles
  let y = 0;
  for (let i = 0; i < 3; i++) {
    let l = 1;
    for (let j = 0; j < 3; j++) if (j !== i) l *= (d - xs[j]) / (xs[i] - xs[j]);
    y += h[i] * l;
  }
  return y;
}

/** Least-squares best handles for the kept readings (the bot uses it; the scene uses it to grade the fit). */
export function bestHandles(model: Model, rs: Reading[]): number[] {
  const pts = rs.filter((p) => !p.excluded);
  const xs = HANDLE_DAYS[model];
  const n = model === 'line' ? 2 : 3;
  if (pts.length < n) return xs.map(() => pts.reduce((s, p) => s + p.cm, 0) / Math.max(1, pts.length));
  // normal equations for y = sum c_k d^k
  const A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0);
  for (const p of pts) for (let i = 0; i < n; i++) {
    b[i] += p.cm * p.day ** i;
    for (let j = 0; j < n; j++) A[i][j] += p.day ** (i + j);
  }
  const c = solve(A, b);
  return xs.map((d) => c.reduce((s, ck, k) => s + ck * d ** k, 0));
}
function solve(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return Array(n).fill(0);
    for (let k = i + 1; k < n; k++) {
      const f = M[k][i] / M[i][i];
      for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - M[i].slice(i + 1, n).reduce((s, v, j) => s + v * x[i + 1 + j], 0)) / M[i][i];
  return x;
}

/** Root-mean-square distance from the kept readings to a curve. */
export function rms(model: Model, h: number[], rs: Reading[]): number {
  const pts = rs.filter((p) => !p.excluded);
  if (!pts.length) return 99;
  return Math.sqrt(pts.reduce((s, p) => s + (p.cm - curveAt(model, h, p.day)) ** 2, 0) / pts.length);
}
/** Fit meter, 0-100: 100 = as good as the least-squares fit of your own model, falls off as you drift. */
export function fitPct(model: Model, h: number[], rs: Reading[]): number {
  const mine = rms(model, h, rs), best = rms(model, bestHandles(model, rs), rs);
  return Math.max(0, Math.min(100, Math.round(100 - (mine - best) * 25)));
}

/** How spread out the gauges are: 0 (all bunched) .. 1 (covering Dec 1-14 evenly). */
export function spread(days: number[]): number {
  if (days.length < 2) return 0;
  const s = [...days].sort((a, b) => a - b);
  const span = (s[s.length - 1] - s[0]) / (PAST - 1);
  // biggest hole between gauges, compared with the ideal even spacing
  const ideal = (PAST - 1) / (s.length - 1);
  const gap = Math.max(...s.slice(1).map((d, i) => d - s[i]));
  return Math.max(0, Math.min(1, span * Math.min(1, (ideal * 1.6) / gap)));
}

export type Verdict = 'accept' | 'minor' | 'reject';
export interface Review { who: string; topic: string; verdict: Verdict; note: string; points: number }
export interface StudyResult {
  forecast: number;
  actual: number;
  error: number;
  band: number;
  inBand: boolean;
  fit: number;
  spread: number;
  reviews: Review[];
  points: number;
}

/** Score a published study. `future` are the revealed readings for days PAST+1..DAYS (the last one is Dec 24). */
export function review(study: Study, hypo: Model, h: number[], readings: Reading[], band: number, actual: number): StudyResult {
  const forecast = round1(curveAt(hypo, h, DAYS));
  const error = round1(Math.abs(forecast - actual));
  const inBand = error <= band;
  const fit = fitPct(hypo, h, readings);
  const sp = spread(readings.map((r) => r.day));

  // Reviewer 1, method: right hypothesis + spread-out gauges
  const hypoOk = hypo === study.model;
  const methodPts = (hypoOk ? 100 : 0) + Math.round(sp * 150);
  const method: Review = {
    who: 'Elf Reviewer 1', topic: 'Method', points: methodPts,
    verdict: hypoOk && sp >= 0.7 ? 'accept' : hypoOk || sp >= 0.7 ? 'minor' : 'reject',
    note: !hypoOk ? (hypo === 'line' ? 'This snow clearly curves. A straight line was the wrong hypothesis.' : 'Why a curve? A simple straight line explains this data.')
      : sp >= 0.7 ? 'Nice spread of gauges. Good experimental design.' : 'Your gauges are bunched together. Spread them over the whole fortnight.',
  };

  // Reviewer 2, data: fit quality + handling the bad reading
  const plowed = readings.find((r) => r.plow);
  const goodDropped = readings.filter((r) => r.excluded && !r.plow).length;
  const outlierPts = plowed ? (plowed.excluded ? 100 : 0) : 0;
  const dataPts = Math.round(fit * 1.5) + outlierPts - goodDropped * 50;
  const data: Review = {
    who: 'Elf Reviewer 2', topic: 'Data', points: dataPts,
    verdict: (plowed && !plowed.excluded) || goodDropped > 1 || fit < 60 ? 'reject' : fit >= 85 && !goodDropped ? 'accept' : 'minor',
    note: plowed && !plowed.excluded ? 'One reading is a snowplow pile! You kept it and it skewed your fit.'
      : goodDropped ? `You threw away ${goodDropped} good reading${goodDropped > 1 ? 's' : ''}. That is cherry-picking.`
        : plowed ? 'Good catch on the snowplow reading. Clean data.'
          : fit >= 85 ? 'Tight fit through the data.' : 'Your line misses the dots. Fit it closer.',
  };

  // Reviewer 3, forecast: accuracy + a bold (narrow) band that still holds the truth
  const accPts = Math.max(0, Math.round(300 - 40 * error));
  const bandPts = inBand ? Math.max(25, Math.round(200 * (1 - (band - BAND_MIN) / (BAND_MAX - BAND_MIN + 1)))) : 0;
  const fc: Review = {
    who: 'Elf Reviewer 3', topic: 'Forecast', points: accPts + bandPts,
    verdict: inBand && error <= 3 ? 'accept' : inBand || error <= 4 ? 'minor' : 'reject',
    note: !inBand ? `Off by ${error} cm and outside your error band.`
      : band >= 6 ? `Inside the band, but ±${band} cm is playing it very safe.`
        : error <= 1.5 ? `Spot on: off by only ${error} cm.` : `Within the band, off by ${error} cm.`,
  };

  const reviews = [method, data, fc];
  return { forecast, actual, error, band, inBand, fit, spread: sp, reviews, points: reviews.reduce((s, r) => s + Math.max(0, r.points), 0) };
}


