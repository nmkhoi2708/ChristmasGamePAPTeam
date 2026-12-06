/**
 * Block Exam blueprints: 10 x 10 grids, one character per cell, row 0 at the top.
 * '.' empty, S snow, I ice, P pine, W wood, R red, G gold.
 */
export const BLOCKS = ['S', 'I', 'P', 'W', 'R', 'G'] as const;
export type Block = (typeof BLOCKS)[number];
export const BLOCK_NAMES: Record<Block, string> = { S: 'Snow', I: 'Ice', P: 'Pine', W: 'Wood', R: 'Red', G: 'Gold' };
export const GRID = 10;

export interface Blueprint { name: string; rows: string[]; closedBook?: boolean }

export const BLUEPRINTS: Blueprint[] = [
  {
    name: 'Igloo',
    rows: [
      '..........',
      '..........',
      '..........',
      '...IIII...',
      '..IIIIII..',
      '.IIIIIIII.',
      '.IIII..II.',
      '.IIII..II.',
      '.IIII..II.',
      'SSSSSSSSSS',
    ],
  },
  {
    name: 'Christmas Tree',
    rows: [
      '....GG....',
      '....PP....',
      '...PPPP...',
      '...PRPP...',
      '..PPPPPP..',
      '..PPPPGP..',
      '.PPRPPPPP.',
      'PPPPPPRPPP',
      '....WW....',
      '....WW....',
    ],
  },
  {
    name: 'Snowman',
    closedBook: true,
    rows: [
      '...WWWW...',
      '..WWWWWW..',
      '...SSSS...',
      '...WSSW...',
      '...SSSS...',
      '...RRRR...',
      '..SSSSSS..',
      '.WSSGGSSW.',
      '..SSGGSS..',
      '...SSSS...',
    ],
  },
];

export type Build = (Block | null)[][];

export const emptyBuild = (): Build => Array.from({ length: GRID }, () => Array<Block | null>(GRID).fill(null));
export const cellOf = (bp: Blueprint, x: number, y: number): Block | null => {
  const c = bp.rows[y][x];
  return c === '.' ? null : (c as Block);
};

export interface Marking {
  /** Cells the blueprint fills that you filled with the right block. */
  right: number;
  /** Cells you filled with the wrong block, or filled where the blueprint is empty. */
  wrong: number;
  /** Cells the blueprint fills that you left empty. */
  missing: number;
  /** Blocks in the blueprint. */
  total: number;
  /** 0..100: right / (blueprint blocks + extra blocks you placed outside it). */
  accuracy: number;
}

export function mark(bp: Blueprint, build: Build): Marking {
  let right = 0, wrong = 0, missing = 0, total = 0, extra = 0;
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const want = cellOf(bp, x, y), got = build[y][x];
    if (want) total++;
    if (want && got === want) right++;
    else if (got) { wrong++; if (!want) extra++; }
    else if (want) missing++;
  }
  return { right, wrong, missing, total, accuracy: Math.round((100 * right) / (total + extra)) };
}

export const GRADES = ['F', 'D', 'C', 'B', 'A', 'A+'] as const;
export function gradeOf(accuracy: number): number {
  if (accuracy >= 100) return 5;
  if (accuracy >= 85) return 4;
  if (accuracy >= 75) return 3;
  if (accuracy >= 60) return 2;
  if (accuracy >= 40) return 1;
  return 0;
}

/** Points for one build: 20 per right block, -10 per wrong one, +500 for a perfect build, +30 per second left if it got a B (75%) or better. */
export function buildScore(m: Marking, secondsLeft: number): { points: number; timeBonus: number; perfect: number } {
  const perfect = m.accuracy >= 100 ? 500 : 0;
  const timeBonus = m.accuracy >= 75 ? Math.floor(secondsLeft) * 30 : 0;
  return { points: Math.max(0, m.right * 20 - m.wrong * 10) + perfect + timeBonus, timeBonus, perfect };
}
