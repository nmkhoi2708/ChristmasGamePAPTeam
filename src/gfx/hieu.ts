import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, type Pose, drawChibi } from './chibi';

export const HIEU_KEY = 'hieu';
export const HIEU_PORTRAIT = 'hieu-portrait';

/** Hieu's frames, in order: 0 idle, then the four Mirror Check poses. */
export const HIEU_FRAMES: Pose[] = ['idle', 'flex', 'flexL', 'flexR', 'selfie'];
export const HIEU_FRAME = { idle: 0, up: 1, left: 2, right: 3, down: 4 } as const;

/** Hieu in the shared chibi style (from Khoi's gym mirror selfie). Portrait = head crop. */
export function generateHieu(scene: Phaser.Scene): void {
  const tex = makeCanvasTexture(scene, HIEU_KEY, CHIBI_W * HIEU_FRAMES.length, CHIBI_H, (ctx) => {
    HIEU_FRAMES.forEach((p, i) => drawChibi(ctx, LOOKS.hieu, 'down', p, CHIBI_W * i, 0));
  });
  HIEU_FRAMES.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  makeCanvasTexture(scene, HIEU_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.hieu, 'down', 'idle', 0, 0));
}
