import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const LONG_KEY = 'long';
export const LONG_PORTRAIT = 'long-portrait';

/**
 * Long in the shared chibi style, always with the mic.
 * Frame 0 mic at the mouth, frame 1 mic + fist in the air (hype), frame 2 plain idle (no mic).
 */
export function generateLong(scene: Phaser.Scene): void {
  const poses = ['mic', 'micHype', 'idle'] as const;
  const tex = makeCanvasTexture(scene, LONG_KEY, CHIBI_W * poses.length, CHIBI_H, (ctx) => {
    poses.forEach((p, i) => drawChibi(ctx, LOOKS.long, 'down', p, CHIBI_W * i, 0));
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  makeCanvasTexture(scene, LONG_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.long, 'down', 'idle', 0, 0));
}
