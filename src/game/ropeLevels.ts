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

/** Level 2 (game/levels.ts): three harder rooms with the same tools. Also checked by scripts/solve-ropes.mjs (pass "hard"). */
export const ROPE_LEVELS_HARD: LevelDef[] = [
  {
    name: 'Black Ice',
    gift: { x: 480, y: 180 },
    ropes: [{ x: 300, y: 60 }, { x: 660, y: 60 }, { x: 480, y: 40 }],
    icicles: [{ x: 360, y: 540, w: 210, up: true }, { x: 760, y: 0, w: 200 }],
    flakes: [{ x: 800, y: 227 }, { x: 667, y: 283 }, { x: 548, y: 249 }],
    stocking: { x: 682, y: 480 },
  },
  {
    name: 'Double Holly',
    gift: { x: 150, y: 150 },
    ropes: [{ x: 290, y: 50 }],
    hooks: [{ x: 470, y: 250, r: 90 }, { x: 720, y: 220, r: 90 }],
    icicles: [{ x: 240, y: 540, w: 300, up: true }, { x: 820, y: 540, w: 140, up: true }],
    flakes: [{ x: 340, y: 245 }, { x: 478, y: 342 }, { x: 615, y: 331 }],
    stocking: { x: 700, y: 488 },
  },
  {
    name: 'Bounce House',
    gift: { x: 300, y: 170 },
    ropes: [{ x: 300, y: 50 }, { x: 160, y: 120 }],
    pillows: [{ x: 330, y: 430, w: 120, angle: 24 }],
    balloons: [{ x: 600, y: 290 }],
    icicles: [{ x: 520, y: 0, w: 200 }, { x: 0, y: 540, w: 220, up: true }],
    flakes: [{ x: 359, y: 349 }, { x: 595, y: 301 }, { x: 623, y: 190 }],
    stocking: { x: 640, y: 482 },
  },
];
