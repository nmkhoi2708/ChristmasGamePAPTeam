import type { LevelDef } from './ropeSim';
export { RopeSim } from './ropeSim';

/** Chi Anh's three gift drop levels (960x540 screen coords). Checked winnable by scripts/solve-ropes.mjs. */
export const ROPE_LEVELS: LevelDef[] = [
  {
    name: 'First Snow',
    gift: { x: 480, y: 200 },
    ropes: [{ x: 330, y: 80 }, { x: 630, y: 80 }],
    flakes: [{ x: 745, y: 236 }, { x: 545, y: 262 }, { x: 632, y: 392 }],
    stocking: { x: 632, y: 476 },
    hint: 'Swipe across a rope to cut it. Drop the gift into the stocking!',
  },
  {
    name: 'Holly Hook',
    gift: { x: 140, y: 170 },
    ropes: [{ x: 300, y: 60 }],
    hooks: [{ x: 540, y: 300, r: 100 }],
    icicles: [{ x: 300, y: 540, w: 210, up: true }, { x: 690, y: 540, w: 270, up: true }],
    flakes: [{ x: 462, y: 228 }, { x: 600, y: 372 }, { x: 478, y: 380 }],
    stocking: { x: 612, y: 488 },
    hint: 'Swing the gift into the holly hook: it grabs it with a new rope.',
  },
  {
    name: 'Up and Away',
    gift: { x: 300, y: 170 },
    ropes: [{ x: 300, y: 50 }],
    pillows: [{ x: 310, y: 420, w: 120, angle: 20 }],
    balloons: [{ x: 570, y: 300 }],
    icicles: [{ x: 500, y: 0, w: 170 }],
    flakes: [{ x: 460, y: 282 }, { x: 576, y: 190 }, { x: 581, y: 100 }],
    stocking: { x: 582, y: 482 },
    hint: 'Balloons lift the gift. Tap a balloon to pop it.',
  },
];
