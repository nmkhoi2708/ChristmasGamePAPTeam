import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const DUY_KEY = 'duy';
export const DUY_PORTRAIT = 'duy-portrait';

/** Duy in the shared chibi style: frame 0 idle, frames 1/2 jogging on the spot. */
export function generateDuy(scene: Phaser.Scene): void {
  const poses = ['idle', 'stepA', 'stepB'] as const;
  const tex = makeCanvasTexture(scene, DUY_KEY, CHIBI_W * poses.length, CHIBI_H, (ctx) => {
    poses.forEach((p, i) => drawChibi(ctx, LOOKS.duy, 'down', p, CHIBI_W * i, 0));
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  makeCanvasTexture(scene, DUY_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.duy, 'down', 'idle', 0, 0));
}
