import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const HUY_KEY = 'huy';
export const HUY_PORTRAIT = 'huy-portrait';

/** Huy in the shared chibi style: frame 0 idle, frames 1/2 the "6 7" hand scale (left high / right high). */
export function generateHuy(scene: Phaser.Scene): void {
  const poses = ['idle', 'sixA', 'sixB'] as const;
  const tex = makeCanvasTexture(scene, HUY_KEY, CHIBI_W * poses.length, CHIBI_H, (ctx) => {
    poses.forEach((p, i) => drawChibi(ctx, LOOKS.huy, 'down', p, CHIBI_W * i, 0));
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  makeCanvasTexture(scene, HUY_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.huy, 'down', 'idle', 0, 0));
}
