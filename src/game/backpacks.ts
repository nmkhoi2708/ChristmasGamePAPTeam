/**
 * Kiet's backpack puzzles (his level 2, scenes/BackpackScene.ts). Each bag is written as its SOLUTION: every
 * letter is one piece, so the pieces always fill the bag exactly. The scene cuts them out and scrambles them.
 */
export interface Cell { x: number; y: number }

export interface BackpackDef {
  name: string;
  rows: string[];
  /** Kiet, at the start of this bag (from the second one on). */
  line: string;
  /** Kiet, when this bag closes (not the last one). */
  doneLine: string;
}

export const BACKPACKS: BackpackDef[] = [
  {
    name: 'Day bag',
    rows: [
      'AABB',
      'ACCB',
      'DCCE',
      'DDEE',
    ],
    line: '',
    doneLine: 'It closes. Huh. It never closes.',
  },
  {
    name: 'Market bag',
    rows: [
      'AAABB',
      'CADBB',
      'CCDDE',
      'CFFEE',
    ],
    line: 'Sorry, there is a bit more. I bought things at the market...',
    doneLine: 'Thank you. One more. The big one. Sorry.',
  },
  {
    name: 'The big one',
    rows: [
      'AABBBC',
      'ADDBCC',
      'EEDFFC',
      'EGGGFH',
      'EGIIHH',
    ],
    line: 'This is everything I own for tonight. Please do not judge.',
    doneLine: '',
  },
];

/** Shift a shape so its top-left is at 0,0. */
export function normalise(cells: Cell[]): Cell[] {
  const mx = Math.min(...cells.map((c) => c.x)), my = Math.min(...cells.map((c) => c.y));
  return cells.map((c) => ({ x: c.x - mx, y: c.y - my }));
}

/** Turn a shape 90 degrees clockwise (and normalise it). */
export function rotate(cells: Cell[]): Cell[] {
  const h = Math.max(...cells.map((c) => c.y)) + 1;
  return normalise(cells.map((c) => ({ x: h - 1 - c.y, y: c.x })));
}
