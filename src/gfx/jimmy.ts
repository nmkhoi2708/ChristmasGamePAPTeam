import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const JIMMY_KEY = 'jimmy';
export const JIMMY_PORTRAIT = 'jimmy-portrait';

/** Jimmy in the shared chibi style: frame 0 idle, frame 1 double-biceps flex. Portrait = head crop. */
export function generateJimmy(scene: Phaser.Scene): void {
  const tex = makeCanvasTexture(scene, JIMMY_KEY, CHIBI_W * 2, CHIBI_H, (ctx) => {
    drawChibi(ctx, LOOKS.jimmy, 'down', 'idle', 0, 0);
    drawChibi(ctx, LOOKS.jimmy, 'down', 'flex', CHIBI_W, 0);
  });
  tex.add(0, 0, 0, 0, CHIBI_W, CHIBI_H);
  tex.add(1, 0, CHIBI_W, 0, CHIBI_W, CHIBI_H);
  // portrait: head and shoulders, 24x24
  makeCanvasTexture(scene, JIMMY_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.jimmy, 'down', 'idle', 0, 0));
}
