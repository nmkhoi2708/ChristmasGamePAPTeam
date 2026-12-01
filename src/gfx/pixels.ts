import Phaser from 'phaser';

/** Draws a sprite described as rows of characters, one char per pixel. '.' is transparent. */
export function drawPixels(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>,
  ox = 0,
  oy = 0,
  flipX = false,
): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c === '.' || c === ' ') continue;
      const color = palette[c];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + (flipX ? row.length - 1 - x : x), oy + y, 1, 1);
    }
  });
}

/** Creates a canvas texture, lets `draw` paint it, and refreshes it. */
export function makeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  tex.refresh();
  return tex;
}

/** Adds the shared 1 px dark-purple outline around everything opaque on a small canvas. */
export function outlineCanvas(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const add: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y) && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) add.push(x, y);
  }
  c.fillStyle = '#2b1b3d';
  for (let i = 0; i < add.length; i += 2) c.fillRect(add[i], add[i + 1], 1, 1);
}
