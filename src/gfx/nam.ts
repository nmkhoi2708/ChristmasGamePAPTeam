import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';

export const NAM_KEY = 'nam';
export const NAM_PORTRAIT = 'nam-portrait';

/** A little 4-point sparkle on the left lens of the shades (the only thing Nam's face ever does). */
function glint(ctx: CanvasRenderingContext2D, ox: number): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + 7, 9, 1, 5);
  ctx.fillRect(ox + 5, 11, 5, 1);
  ctx.fillStyle = '#dff3ff';
  ctx.fillRect(ox + 6, 10, 3, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + 7, 11, 1, 1);
}

/**
 * Nam in the shared chibi style, hands in his pockets.
 * Frame 0 idle (as in Khoi's photo), frame 1 with black shades on, frame 2 shades on + glint.
 */
export function generateNam(scene: Phaser.Scene): void {
  const shaded = { ...LOOKS.nam, shades: ['#111118', '#6f7890'] as [string, string] };
  const tex = makeCanvasTexture(scene, NAM_KEY, CHIBI_W * 3, CHIBI_H, (ctx) => {
    drawChibi(ctx, LOOKS.nam, 'down', 'pockets', 0, 0);
    drawChibi(ctx, shaded, 'down', 'pockets', CHIBI_W, 0);
    drawChibi(ctx, shaded, 'down', 'pockets', CHIBI_W * 2, 0);
    glint(ctx, CHIBI_W * 2);
  });
  for (let i = 0; i < 3; i++) tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H);
  makeCanvasTexture(scene, NAM_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.nam, 'down', 'pockets', 0, 0));
}

/**
 * Additive light textures for Nam's aura (white, tinted at runtime): a soft halo in stepped
 * pixel bands, a spark and a vertical beam. Also used by the faint glow behind him on campus.
 */
export function makeAuraTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('aura-glow')) return;
  const R = 32;
  makeCanvasTexture(scene, 'aura-glow', R * 2, R * 2, (c) => {
    for (let y = 0; y < R * 2; y += 2) for (let x = 0; x < R * 2; x += 2) {
      const d = Math.hypot(x + 1 - R, y + 1 - R) / R;
      if (d >= 1) continue;
      // 6 hard bands so it reads as pixel art when scaled up
      const a = Math.round((1 - d) ** 1.6 * 6) / 6;
      if (a <= 0) continue;
      c.fillStyle = `rgba(255,255,255,${a})`;
      c.fillRect(x, y, 2, 2);
    }
  });
  makeCanvasTexture(scene, 'aura-spark', 3, 3, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(0, 1, 3, 1); c.fillRect(1, 0, 1, 3);
    c.fillStyle = '#ffffff'; c.fillRect(1, 1, 1, 1);
  });
  makeCanvasTexture(scene, 'aura-beam', 16, 32, (c) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
      const across = 1 - Math.abs(x + 0.5 - 8) / 8;
      const up = Math.min(1, (y + 1) / 12);
      const a = Math.round(across ** 1.5 * up * 5) / 5;
      if (a <= 0) continue;
      c.fillStyle = `rgba(255,255,255,${a})`;
      c.fillRect(x, y, 1, 1);
    }
  });
}
