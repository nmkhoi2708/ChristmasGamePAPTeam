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
}
