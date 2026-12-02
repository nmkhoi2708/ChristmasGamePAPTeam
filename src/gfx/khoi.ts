import Phaser from 'phaser';
import { drawPixels, makeCanvasTexture, outlineCanvas } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const KHOI_KEY = 'khoi';
export const KHOI_PORTRAIT = 'khoi-portrait';
export const KHOI_PROPS = 'khoi-props';
export const PLATE_KEY = 'feast-plate';

/** Every food (and not-food) that can fall in Feast Fall. Texture key = `food-${id}`. */
export const FOOD_IDS = ['gingerbread', 'candycane', 'pie', 'chicken', 'pudding', 'banhchung', 'coal', 'burnt'] as const;
export type FoodId = (typeof FOOD_IDS)[number];
export const foodKey = (id: FoodId) => `food-${id}`;

/**
 * Khoi in the shared chibi style (from his photo: messy fringe, side-eye, black suit, white shirt, black tie).
 * Frame 0 facing you, frame 1 the side-eye (photo pose), frame 2 cheering.
 */
export function generateKhoi(scene: Phaser.Scene): void {
  const tex = makeCanvasTexture(scene, KHOI_KEY, CHIBI_W * 3, CHIBI_H, (ctx) => {
    drawChibi(ctx, LOOKS.khoi, 'down', 'idle', 0, 0);
    drawChibi(ctx, LOOKS.khoi, 'down', 'idle', CHIBI_W, 0);
    // side-eye: both pupils pushed to his left, like in the photo
    for (const ex of [7, 15]) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(CHIBI_W + ex, 11, 2, 2);
      ctx.fillStyle = '#2b1b3d'; ctx.fillRect(CHIBI_W + ex + 1, 11, 1, 2);
    }
    drawChibi(ctx, LOOKS.khoi, 'down', 'sixA', CHIBI_W * 2, 0);
  });
  for (let i = 0; i < 3; i++) tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H);
  makeCanvasTexture(scene, KHOI_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.khoi, 'down', 'idle', 0, 0));
  generateFood(scene);
}

const PAL: Record<string, string> = {
  o: '#2b1b3d', w: '#ffffff', g: '#cdd5e3', G: '#9aa6b8',
  r: '#e23b3b', R: '#a8253a', y: '#f2c14e', Y: '#c48a2a',
  b: '#c47c3e', B: '#7a4524', d: '#5a3018', k: '#2a2230', K: '#15111a', s: '#6f6878',
  e: '#2fa35a', E: '#1f6b3a', l: '#8fd16a', c: '#f4e2c0', C: '#e3c48e', t: '#b07a4a',
  p: '#ff8fb0', n: '#3a2a1c', h: '#8a8a96',
};

function generateFood(scene: Phaser.Scene): void {
  const sprites: Record<FoodId, string[]> = {
    gingerbread: [
      '.....bbbb.....',
      '....bbbbbb....',
      '....bwbbwb....',
      '....bbbbbb....',
      '....bbwwbb....',
      '.bb..bbbb..bb.',
      'bbbbbbbbbbbbbb',
      '.bbbbbrbbbbbb.',
      '....bbbbbB....',
      '....bbrbbB....',
      '....bbbbbB....',
      '...bbb..bbB...',
      '..bbbb..bbbB..',
      '..wbb....bbw..',
    ],
    candycane: [
      '....wwrrw.....',
      '...rw....rw...',
      '..wr......rw..',
      '..rw.......r..',
      '..w........w..',
      '...........r..',
      '..........rw..',
      '..........wr..',
      '..........rw..',
      '..........wr..',
      '..........rw..',
      '..........wr..',
      '..........rw..',
      '..........ww..',
    ],
    pie: [
      '..............',
      '..............',
      '......e.......',
      '.....ere......',
      '...cCcCcCcc...',
      '..cCcwcCcCcc..',
      '.cCcCcCcCcCcc.',
      '.CbCbCbCbCbCC.',
      '.cdBdBdBdBdBc.',
      '..cccccccccc..',
      '...gggggggg...',
      '..............',
      '..............',
      '..............',
    ],
    chicken: [
      '..............',
      '......bbbb....',
      '....bbbbbbbb..',
      '...bbcbbbbbbB.',
      '..bbcbbbbbbbB.',
      '..bbbbbbbbbBB.',
      '..bbbbbbbbBB..',
      '...bbbbbBBB...',
      '....BBBBB.....',
      '.....wcw......',
      '....wcw.......',
      '..wwcw........',
      '.wwwww........',
      '..ww..........',
    ],
    pudding: [
      '......E.......',
      '....eEeE.r....',
      '.....eErR.....',
      '...wwwwwwww...',
      '..wwwwwwwwww..',
      '.wnwwnwwwnwww.',
      '.nnwnnnwnnnwn.',
      '.nnnnnnnnnnnn.',
      '.nnnBnnnnBnnn.',
      '.nnnnnnBnnnnn.',
      '..nnBnnnnnnB..',
      '...nnnnnnnn...',
      '....gggggg....',
      '..............',
    ],
    banhchung: [
      '..............',
      '.eeeeeteeeeee.',
      '.eleeeteeeeeE.',
      '.eeeeeteeeeeE.',
      '.eeeeeteeeeeE.',
      '.eeeeeteeeeeE.',
      '.tttttttttttt.',
      '.eeeeeteeeeeE.',
      '.eeeeeteeeeeE.',
      '.eeeeeteeeeeE.',
      '.eeeeeteeeeeE.',
      '.eEEEEtEEEEEE.',
      '..............',
      '..............',
    ],
    coal: [
      '..............',
      '..............',
      '.....kkk......',
      '...kkkkkkk....',
      '..kksKkkkkk...',
      '..kssKkkkKkk..',
      '.kkskkkkkKKk..',
      '.kkkkkKkkkKKk.',
      '.kkKkkkkkKKKk.',
      '..kkkkkKKKKk..',
      '..kKKKKKKKk...',
      '....KKKKK.....',
      '..............',
      '..............',
    ],
    burnt: [
      '...h....h.....',
      '....h..h......',
      '...h....h.....',
      '..............',
      '....nnnnnn....',
      '..nnnKnnnnnn..',
      '.nnKnnnnnKnnn.',
      '.nnnnnBnnnnnn.',
      '.nnnnnnnKnnnn.',
      '.nnKnnnnnnnKn.',
      '..nnnnnKnnnn..',
      '....nnnnnn....',
      '..............',
      '..............',
    ],
  };
  for (const id of FOOD_IDS) {
    makeCanvasTexture(scene, foodKey(id), 16, 16, (ctx) => {
      // smoke wisps stay un-outlined: draw the cookie first, outline it, then the smoke
      const rows = sprites[id].map((r) => (id === 'burnt' ? r.replace(/h/g, '.') : r));
      drawPixels(ctx, rows, PAL, 1, 1);
      outlineCanvas(ctx, 16, 16);
      if (id === 'burnt') drawPixels(ctx, sprites[id].map((r) => r.replace(/[^h]/g, '.')), PAL, 1, 1);
    });
  }

  // the catching plate: a wide white dinner plate with a holly-red rim and green trim, seen from the side (40 x 8)
  makeCanvasTexture(scene, PLATE_KEY, 42, 9, (ctx) => {
    drawPixels(ctx, [
      'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
      'weeweeweeweeweeweeweeweeweeweeweeweeweew',
      '.wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwg.',
      '..gwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwgg..',
      '....ggggggggggggggggggggggggggggggggG...',
      '..........GGGGGGGGGGGGGGGGGGGG..........',
    ], PAL, 1, 1);
    outlineCanvas(ctx, 42, 9);
  });

  // hub prop: a little festive table with a pudding and a plate of gingerbread (20 x 18)
  makeCanvasTexture(scene, KHOI_PROPS, 22, 20, (ctx) => {
    drawPixels(ctx, [
      '.......E............',
      '.....eEeEr..........',
      '....wwwwwww....bb...',
      '...wnwnnwnnw..bbbb..',
      '...nnnnnnnnn..bwwb..',
      '...nnBnnnBnn.wbbbbw.',
      '....ggggggg..gwwwwg.',
      'rrrrrrrrrrrrrrrrrrrr',
      'rwrrrwrrrwrrrwrrrwrr',
      'RRRRRRRRRRRRRRRRRRRR',
      '.R..B..........B..R.',
      '....B..........B....',
      '....B..........B....',
      '....B..........B....',
      '....B..........B....',
      '....B..........B....',
      '...BB..........BB...',
    ], PAL, 1, 2);
    outlineCanvas(ctx, 22, 20);
  });
}
