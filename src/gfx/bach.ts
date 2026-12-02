import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const BACH_KEY = 'bach';
export const BACH_PORTRAIT = 'bach-portrait';

/**
 * Bach in the shared chibi style, from Khoi's photo.
 * Frame 0 idle, frame 1 his photo pose (finger on the cheek, pointing at you), frame 2 cheering.
 */
export function generateBach(scene: Phaser.Scene): void {
  const poses = ['idle', 'point', 'sixA'] as const;
  const tex = makeCanvasTexture(scene, BACH_KEY, CHIBI_W * poses.length, CHIBI_H, (ctx) => {
    poses.forEach((p, i) => drawChibi(ctx, LOOKS.bach, 'down', p, CHIBI_W * i, 0));
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  makeCanvasTexture(scene, BACH_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.bach, 'down', 'point', 0, 0));
}
