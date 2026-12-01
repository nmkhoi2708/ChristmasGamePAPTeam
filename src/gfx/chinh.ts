import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const CHINH_KEY = 'chinh';
export const CHINH_PORTRAIT = 'chinh-portrait';

/** Chinh in the shared chibi style: frame 0 idle (camera on the chest), frame 1 camera raised. */
export function generateChinh(scene: Phaser.Scene): void {
  const poses = ['idle', 'shoot'] as const;
  const tex = makeCanvasTexture(scene, CHINH_KEY, CHIBI_W * poses.length, CHIBI_H, (ctx) => {
    poses.forEach((p, i) => drawChibi(ctx, LOOKS.chinh, 'down', p, CHIBI_W * i, 0));
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  makeCanvasTexture(scene, CHINH_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.chinh, 'down', 'idle', 0, 0));
}
