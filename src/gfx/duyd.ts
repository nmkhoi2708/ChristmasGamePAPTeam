import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const DUYD_KEY = 'duyd';
export const DUYD_PORTRAIT = 'duyd-portrait';
/** Duy (D) is tall: his sprite is 4 px taller than everyone else's (longer body and legs). */
export const DUYD_H = 36;
/** Which row of the normal 32 px chibi each of his 36 rows copies. */
const ROWS = [...Array(22).keys(), 21, 22, 22, 23, 24, 25, 26, 26, 27, 27, 28, 29, 30, 31];

/** Duy (D) in the shared chibi style, stretched tall: frame 0 idle, frames 1/2 cheering (hands up, alternating). */
export function generateDuyD(scene: Phaser.Scene): void {
  const poses = ['idle', 'sixA', 'sixB'] as const;
  const tmp = document.createElement('canvas');
  tmp.width = CHIBI_W; tmp.height = CHIBI_H;
  const t = tmp.getContext('2d')!;
  const tex = makeCanvasTexture(scene, DUYD_KEY, CHIBI_W * poses.length, DUYD_H, (ctx) => {
    poses.forEach((p, i) => {
      t.clearRect(0, 0, CHIBI_W, CHIBI_H);
      drawChibi(t, LOOKS.duyd, 'down', p, 0, 0);
      ROWS.forEach((src, y) => ctx.drawImage(tmp, 0, src, CHIBI_W, 1, CHIBI_W * i, y, CHIBI_W, 1));
    });
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, DUYD_H));
  makeCanvasTexture(scene, DUYD_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.duyd, 'down', 'idle', 0, 0));
}
