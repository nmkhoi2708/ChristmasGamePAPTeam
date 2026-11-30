import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const PLAYER_KEY = 'player';
export const DIRS = ['down', 'up', 'side'] as const;

/** 9 frames of 24x32: [down, up, side] x [idle, stepA, stepB]. Left = side frames flipped. */
export function generatePlayer(scene: Phaser.Scene): void {
  const poses = ['idle', 'stepA', 'stepB'] as const;
  const tex = makeCanvasTexture(scene, PLAYER_KEY, CHIBI_W * 9, CHIBI_H, (ctx) => {
    DIRS.forEach((dir, d) => poses.forEach((pose, k) => drawChibi(ctx, LOOKS.player, dir, pose, (d * 3 + k) * CHIBI_W, 0)));
  });
  for (let i = 0; i < 9; i++) tex.add(i, 0, i * CHIBI_W, 0, CHIBI_W, CHIBI_H);

  DIRS.forEach((dir, d) => {
    scene.anims.create({
      key: `walk-${dir}`,
      frames: [1, 0, 2, 0].map((s) => ({ key: PLAYER_KEY, frame: d * 3 + s })),
      frameRate: 8,
      repeat: -1,
    });
  });

  // soft oval drop shadow every character stands on
  makeCanvasTexture(scene, 'shadow', 16, 5, (ctx) => {
    ctx.fillStyle = 'rgba(43,27,61,0.28)';
    ctx.fillRect(3, 0, 10, 5); ctx.fillRect(1, 1, 14, 3); ctx.fillRect(0, 2, 16, 1);
  });
}

export function generateProps(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, 'snowflake', 2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 2, 2);
  });

}
