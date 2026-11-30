import Phaser from 'phaser';
import { C } from './palette';
import { drawPixels, makeCanvasTexture } from './pixels';

const P: Record<string, string> = {
  r: C.red, R: C.redDark, w: C.white, s: C.skin, k: C.ink, g: C.green, b: C.boot, h: C.hair,
};

// 16x16 player, top rows shared by every pose
const HAT = [
  '................',
  '.......ww.......',
  '......rrrr......',
  '.....rrrrrr.....',
  '....wwwwwwww....',
];
const HEAD_DOWN = ['.....ssssss.....', '.....skssks.....', '.....ssssss.....'];
const HEAD_UP = ['.....hhhhhh.....', '.....hhhhhh.....', '.....hhhhhh.....'];
const HEAD_SIDE = ['.....hhssss.....', '.....hhssks.....', '.....hhssss.....'];
const BODY_FRONT = [
  '....gggggggg....',
  '...rrrrrrrrrr...',
  '..srrrrwwrrrrs..',
  '...rrrrwwrrrr...',
  '....RRRRRRRR....',
];
const BODY_SIDE = [
  '.....gggggg.....',
  '....rrrrrrrr....',
  '....rrrrrrrrs...',
  '....rrrrrrrr....',
  '....RRRRRRRR....',
];
const LEGS = {
  idle: ['....bbb..bbb....', '................', '................'],
  stepA: ['....bbb.........', '.........bbb....', '................'],
  stepB: ['.........bbb....', '....bbb.........', '................'],
};

export const PLAYER_KEY = 'player';
export const DIRS = ['down', 'up', 'side'] as const;

/** 9 frames: [down, up, side] x [idle, stepA, stepB]. Left = side frames flipped. */
export function generatePlayer(scene: Phaser.Scene): void {
  const heads = { down: HEAD_DOWN, up: HEAD_UP, side: HEAD_SIDE };
  const bodies = { down: BODY_FRONT, up: BODY_FRONT, side: BODY_SIDE };
  const steps = [LEGS.idle, LEGS.stepA, LEGS.stepB];
  const tex = makeCanvasTexture(scene, PLAYER_KEY, 16 * 9, 16, (ctx) => {
    DIRS.forEach((dir, d) => {
      steps.forEach((legs, s) => {
        drawPixels(ctx, [...HAT, ...heads[dir], ...bodies[dir], ...legs], P, (d * 3 + s) * 16, 0);
      });
    });
  });
  for (let i = 0; i < 9; i++) tex.add(i, 0, i * 16, 0, 16, 16);

  DIRS.forEach((dir, d) => {
    scene.anims.create({
      key: `walk-${dir}`,
      frames: [1, 0, 2, 0].map((s) => ({ key: PLAYER_KEY, frame: d * 3 + s })),
      frameRate: 8,
      repeat: -1,
    });
  });
}

export function generateProps(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, 'snowflake', 2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 2, 2);
  });

  makeCanvasTexture(scene, 'snowball', 6, 6, (ctx) => {
    drawPixels(ctx, ['.wwww.', 'wwwwww', 'wwwwwb', 'wwwwwb', 'wwwwbb', '.bbbb.'], { w: '#ffffff', b: C.snowDeep });
  });

  // Bullseye target on a post, 16x24
  makeCanvasTexture(scene, 'target', 16, 24, (ctx) => {
    drawPixels(ctx, [
      '.....wwwwww.....',
      '...wwrrrrrrww...',
      '..wrrwwwwwwrrw..',
      '.wrrwwrrrrwwrrw.',
      '.wrwwrrrrrrwwrw.',
      'wrrwrrwwwwrrwrrw',
      'wrwwrrwrrwrrwwrw',
      'wrwwrrwrrwrrwwrw',
      'wrrwrrwwwwrrwrrw',
      '.wrwwrrrrrrwwrw.',
      '.wrrwwrrrrwwrrw.',
      '..wrrwwwwwwrrw..',
      '...wwrrrrrrww...',
      '.....wwwwww.....',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '.....bbbbbb.....',
      '....wwwwwwww....',
    ], { w: C.white, r: C.red, b: C.wood });
  });

  // Big plaza tree, 48x64
  makeCanvasTexture(scene, 'giant-tree', 48, 64, (ctx) => {
    const fill = (c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    fill(C.trunk, 21, 54, 6, 8);
    const tiers: [number, number][] = [[6, 8], [14, 10], [24, 12], [36, 14]]; // [top, height]
    tiers.forEach(([top, h], t) => {
      for (let r = 0; r < h; r++) {
        const w = 8 + t * 8 + r * 2;
        const x = Math.round((48 - w) / 2);
        fill(C.pine, x, top + r, w, 1);
        fill(C.pineLight, x, top + r, Math.max(2, Math.floor(w / 3)), 1);
      }
      fill(C.white, 24 - 3 - t, top + h - 1, 6 + t * 2, 1);
    });
    const ornaments: [number, number, string][] = [
      [20, 12, C.red], [27, 16, C.gold], [17, 22, C.gold], [30, 21, C.red], [23, 27, C.red],
      [14, 32, C.red], [33, 30, '#5ab3e8'], [22, 34, C.gold], [11, 44, C.gold], [26, 41, '#5ab3e8'],
      [36, 46, C.red], [19, 47, C.red], [30, 49, C.gold],
    ];
    ornaments.forEach(([x, y, c]) => fill(c, x, y, 2, 2));
    // star
    fill(C.gold, 23, 0, 2, 7);
    fill(C.gold, 20, 3, 8, 2);
    fill('#fff6c8', 23, 3, 2, 2);
    fill(C.door, 18, 60, 12, 2);
  });
}
