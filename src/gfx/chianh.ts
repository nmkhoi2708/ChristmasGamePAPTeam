import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const CHIANH_KEY = 'chianh';
export const CHIANH_PORTRAIT = 'chianh-portrait';

/** Chi Anh in the shared chibi style: frame 0 idle, frames 1/2 cheering (hands up, alternating). */
export function generateChiAnh(scene: Phaser.Scene): void {
  const poses = ['idle', 'sixA', 'sixB'] as const;
  const tex = makeCanvasTexture(scene, CHIANH_KEY, CHIBI_W * poses.length, CHIBI_H, (ctx) => {
    poses.forEach((p, i) => drawChibi(ctx, LOOKS.chianh, 'down', p, CHIBI_W * i, 0));
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  makeCanvasTexture(scene, CHIANH_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.chianh, 'down', 'idle', 0, 0));
}
