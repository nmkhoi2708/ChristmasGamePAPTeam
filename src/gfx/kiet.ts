import Phaser from 'phaser';
import { drawPixels, makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const KIET_KEY = 'kiet';
export const KIET_PORTRAIT = 'kiet-portrait';
export const ITEM_SIZE = 12;
export const itemKey = (id: string) => `kiet-item-${id}`;

/**
 * Kiet in the shared chibi style (from Khoi's photo).
 * Frame 0 facing you, frame 1 glancing to his left, frame 2 glancing to his right (he checks nobody is coming).
 */
export function generateKiet(scene: Phaser.Scene): void {
  const tex = makeCanvasTexture(scene, KIET_KEY, CHIBI_W * 3, CHIBI_H, (ctx) => {
    drawChibi(ctx, LOOKS.kiet, 'down', 'idle', 0, 0);
    drawChibi(ctx, LOOKS.kiet, 'side', 'idle', CHIBI_W, 0);
    drawChibi(ctx, LOOKS.kiet, 'side', 'idle', CHIBI_W * 2, 0, true);
  });
  for (let i = 0; i < 3; i++) tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H);
  makeCanvasTexture(scene, KIET_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.kiet, 'down', 'idle', 0, 0));
  generateItems(scene);
}

const PAL: Record<string, string> = {
  o: '#2b1b3d', w: '#ffffff', g: '#cdd5e3', r: '#e23b3b', R: '#a8253a', y: '#f2c14e', Y: '#c48a2a',
  b: '#c47c3e', B: '#7a4524', k: '#2b1b3d', c: '#bfe6fa', G: '#2fa35a',
};

/** 12x12 pixel art for each lost item (ids match HUNT_ITEMS in game/kietHunt.ts). */
const ITEMS: Record<string, string[]> = {
  earbuds: [
    '............',
    '...oooooo...',
    '..owwwwwwo..',
    '.owwwwwwwwo.',
    '.oggggggggo.',
    '.owwwwwwwgo.',
    '.owwwywwwgo.',
    '.owwwwwwwgo.',
    '..owwwwwggo.',
    '...oooooo...',
  ],
  cane: [
    '...oooo.....',
    '..orwrwo....',
    '.orwoowro...',
    '.owo..orwo..',
    '.oo...owro..',
    '......orwo..',
    '......owro..',
    '......orwo..',
    '......owro..',
    '......orwo..',
    '.......oo...',
  ],
  ginger: [
    '....oooo....',
    '...obbbbo...',
    '...okbkbo...',
    '...obwwbo...',
    '.ooobbbbooo.',
    'obbbbrbbbbbo',
    '.ooobbbbooo.',
    '...obbwbo...',
    '...obbbbo...',
    '..obbo.obbo.',
    '..ooo...ooo.',
  ],
  mitten: [
    '...ooooo....',
    '..orrrrro...',
    '..orrrrro.o.',
    '..orrrrroro.',
    '..orrrrrrro.',
    '..orrrrrRo..',
    '..orrrrRRo..',
    '..owwwwwwo..',
    '..owgwgwgo..',
    '..oooooooo..',
  ],
  card: [
    '............',
    'oooooooooooo',
    'orrrrrrrrrro',
    'oRrrrrrrrrRo',
    'orRrrrrrrRro',
    'orrRryyrRrro',
    'orrrryyrrrro',
    'orrrrrrrrrro',
    'oRRRRRRRRRRo',
    'oooooooooooo',
  ],
  bell: [
    '.....oo.....',
    '....oYYo....',
    '....oooo....',
    '...oyyyYo...',
    '..oywyyyYo..',
    '..oyyyyyYo..',
    '.oywyyyyyYo.',
    '.oyyyyyyyYo.',
    'oyyyyyyyyyYo',
    'oooooooooooo',
    '....oYYo....',
    '.....oo.....',
  ],
  star: [
    '.....oo.....',
    '....oyyo....',
    '....oyyo....',
    'oooooyyooooo',
    '.oyyywyyyYo.',
    '..oyyyyyYo..',
    '...oyyyyo...',
    '..oyYooyYo..',
    '.oyYo..oYYo.',
    '.ooo....ooo.',
  ],
  globe: [
    '...oooooo...',
    '..occcccco..',
    '.occwcccwco.',
    '.occcGccwco.',
    '.occGGGccco.',
    '.occGGGGcco.',
    '.owwwwwwwwo.',
    '..owwwwwwo..',
    '.oBBBBBBBBo.',
    '.obbbbbbbbo.',
    '.oooooooooo.',
  ],
  cocoa: [
    '....g..g....',
    '...g..g.....',
    '..oooooooo..',
    '..owBBBBwo..',
    '..orrrrrrooo',
    '..orrwwrro.o',
    '..orrrrrrooo',
    '..orrrrrRo..',
    '..oRrrrrRo..',
    '...oooooo...',
  ],
  stocking: [
    '..oooooo....',
    '..owwwwwo...',
    '..owgwgwo...',
    '..orrrrro...',
    '..orrGrro...',
    '..orrrrro...',
    '..orrrrrooo.',
    '..orrrrrrrro',
    '..orrrrrrwwo',
    '...oRRRRwwo.',
    '....ooooo...',
  ],
};

function generateItems(scene: Phaser.Scene): void {
  for (const [id, rows] of Object.entries(ITEMS)) {
    const top = Math.floor((ITEM_SIZE - rows.length) / 2);
    makeCanvasTexture(scene, itemKey(id), ITEM_SIZE, ITEM_SIZE, (ctx) => drawPixels(ctx, rows, PAL, 0, top));
  }
  // dark silhouettes for the HUD tracker slots you have not found yet
  for (const [id, rows] of Object.entries(ITEMS)) {
    const top = Math.floor((ITEM_SIZE - rows.length) / 2);
    const shadow = Object.fromEntries(Object.keys(PAL).map((k) => [k, k === 'o' ? '#3a4a66' : '#1e2a40']));
    makeCanvasTexture(scene, `${itemKey(id)}-dark`, ITEM_SIZE, ITEM_SIZE, (ctx) => drawPixels(ctx, rows, shadow, 0, top));
  }
}
