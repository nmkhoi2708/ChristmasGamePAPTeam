// Checks every level of Chi Anh's gift drop is winnable with all 3 snowflakes, by random search
// over cut / pop timings. Usage: node scripts/solve-ropes.mjs [hard] [levelNumber] [runs]
import { buildSync } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = join(mkdtempSync(join(tmpdir(), 'ropes-')), 'sim.mjs');
buildSync({ entryPoints: ['src/game/ropeLevels.ts'], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const mod = await import(pathToFileURL(out).href);
const { RopeSim } = mod;
// node scripts/solve-ropes.mjs hard [levelNumber] [runs]: the level 2 rooms
const HARD = process.argv[2] === 'hard';
if (HARD) process.argv.splice(2, 1);
const ROPE_LEVELS = HARD ? mod.ROPE_LEVELS_HARD : mod.ROPE_LEVELS;

const only = process.argv[2] ? Number(process.argv[2]) : 0;
const RUNS = Number(process.argv[3] ?? 3000);
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

function run(lv, plan) {
  const sim = new RopeSim(lv);
  const actions = [];
  for (let t = 0; t < 900 && sim.state === 'play'; t++) {
    if (t % 5 === 0) {
      const opts = [];
      for (const r of sim.attachedRopes()) opts.push(['cut', r]);
      if (sim.heldBalloon >= 0) opts.push(['pop']);
      const step = plan ? plan.find((a) => a[0] === t) : null;
      let act = null;
      if (plan) act = step ? step.slice(1) : null;
      else if (opts.length && rnd() < 0.07) act = opts[Math.floor(rnd() * opts.length)];
      if (act) {
        if (act[0] === 'cut') sim.cutRope(act[1]);
        else sim.pop();
        actions.push([t, ...act]);
      }
    }
    sim.step();
  }
  return { sim, actions };
}

ROPE_LEVELS.forEach((lv, li) => {
  if (only && li + 1 !== only) return;
  let wins = 0, best = -1, bestPlan = null, full = 0;
  for (let i = 0; i < RUNS; i++) {
    const { sim, actions } = run(lv);
    if (sim.state !== 'won') continue;
    wins++;
    if (sim.flakeCount === 3) full++;
    if (sim.flakeCount > best || (sim.flakeCount === best && actions.length < bestPlan.length)) { best = sim.flakeCount; bestPlan = actions; }
  }
  const pct = (n) => ((100 * n) / RUNS).toFixed(1) + '%';
  console.log(`${String(li + 1).padStart(2)} ${lv.name.padEnd(22)} win ${pct(wins).padStart(6)}  3-flake ${pct(full).padStart(6)}  best ${best}  ${JSON.stringify(bestPlan)}`);
});
