// Bots Snow Forecast to sanity-check scoring and ranks: node --experimental-strip-types scripts/sim-forecast.mjs
import { STUDIES, DAYS, PAST, GAUGES, read, rng, gauss, bestHandles, review } from '../src/game/forecast.ts';

function run(seed, smart) {
  const r = rng(seed);
  let total = 0; const per = [];
  for (const st of STUDIES) {
    const days = smart ? [1, 4, 6, 9, 11, 14] : [1, 2, 3, 4, 5, 6];
    const rs = days.map((d, i) => read(st, d, i, r));
    if (smart) rs.forEach((x) => { if (x.plow) x.excluded = true; });
    const hypo = smart ? st.model : 'line';
    const h = bestHandles(hypo, rs);
    for (let d = PAST + 1; d < DAYS; d++) gauss(r);
    const actual = Math.round((st.truth(DAYS) + gauss(r) * st.noise) * 10) / 10;
    const res = review(st, hypo, h, rs, smart ? 3 : 6, actual);
    per.push(`${res.points}(err ${res.error})`); total += res.points;
  }
  return { total, per };
}
for (const smart of [true, false]) {
  const totals = [];
  for (let s = 1; s <= 200; s++) totals.push(run(s, smart).total);
  totals.sort((a, b) => a - b);
  console.log(smart ? 'smart bot' : 'lazy bot', 'min', totals[0], 'median', totals[100], 'max', totals[199]);
}
console.log('sample', run(7, true));
