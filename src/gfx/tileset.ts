import Phaser from 'phaser';
import { C } from './palette';
import { makeCanvasTexture } from './pixels';

export const TILE = 16;
export const TILESET_KEY = 'village-tiles';

/**
 * Generates the placeholder tileset at runtime so the repo needs no binary art yet.
 * Tile order matches the gids in scripts/gen-village-map.mjs (gid = index + 1).
 * To swap in real art: export a 160x16 PNG with the same layout to
 * public/assets/tiles/village-tiles.png and load it in BootScene instead.
 */
export function generateTileset(scene: Phaser.Scene): void {
  const tiles: ((ctx: CanvasRenderingContext2D) => void)[] = [
    snow, snowSparkle, path, ice, tree, wall, roof, fence, door, rock,
  ];
  makeCanvasTexture(scene, TILESET_KEY, tiles.length * TILE, TILE, (ctx) => {
    tiles.forEach((draw, i) => {
      ctx.save();
      ctx.translate(i * TILE, 0);
      draw(ctx);
      ctx.restore();
    });
  });
}

const px = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

function snow(ctx: CanvasRenderingContext2D) {
  px(ctx, C.snow, 0, 0, 16, 16);
  [[3, 4], [11, 2], [7, 10], [13, 12], [1, 13]].forEach(([x, y]) => px(ctx, C.snowShade, x, y, 2, 1));
}
function snowSparkle(ctx: CanvasRenderingContext2D) {
  snow(ctx);
  px(ctx, C.sparkle, 8, 6);
  px(ctx, C.sparkle, 7, 7, 3, 1);
  px(ctx, C.sparkle, 8, 8);
  px(ctx, C.snowDeep, 3, 12, 1, 1);
}
function path(ctx: CanvasRenderingContext2D) {
  px(ctx, C.path, 0, 0, 16, 16);
  [[2, 3], [9, 1], [5, 9], [12, 7], [3, 14], [11, 13]].forEach(([x, y]) => px(ctx, C.pathDark, x, y, 2, 1));
}
function ice(ctx: CanvasRenderingContext2D) {
  px(ctx, C.ice, 0, 0, 16, 16);
  px(ctx, C.iceLight, 2, 3, 5, 1);
  px(ctx, C.iceLight, 3, 4, 2, 1);
  px(ctx, C.iceLight, 9, 11, 5, 1);
  px(ctx, C.iceDark, 11, 5, 3, 1);
  px(ctx, C.iceDark, 4, 13, 2, 1);
}
function tree(ctx: CanvasRenderingContext2D) {
  snow(ctx);
  px(ctx, C.trunk, 7, 13, 2, 3);
  // three tiers of branches, widest at the bottom
  const tiers: [number, number, number][] = [[1, 9, 4], [3, 5, 4], [5, 1, 4]];
  tiers.forEach(([inset, top, h]) => {
    for (let r = 0; r < h; r++) {
      const w = 16 - 2 * inset - (h - 1 - r) * 2;
      const x = (16 - w) / 2;
      px(ctx, C.pine, x, top + r, w, 1);
      px(ctx, C.pineLight, x, top + r, Math.max(1, Math.floor(w / 3)), 1);
    }
    px(ctx, C.white, 16 / 2 - 1, top, 2, 1); // snow cap on each tier
  });
  px(ctx, C.white, 4, 12, 3, 1);
  px(ctx, C.white, 10, 8, 2, 1);
}
function wall(ctx: CanvasRenderingContext2D) {
  px(ctx, C.wood, 0, 0, 16, 16);
  for (let y = 3; y < 16; y += 4) px(ctx, C.woodDark, 0, y, 16, 1);
  for (let y = 1; y < 16; y += 4) px(ctx, C.woodLight, 0, y, 16, 1);
}
function roof(ctx: CanvasRenderingContext2D) {
  px(ctx, C.roof, 0, 0, 16, 16);
  for (let y = 5; y < 16; y += 4) {
    px(ctx, C.roofDark, 0, y, 16, 1);
    for (let x = (y % 8 === 1 ? 0 : 4); x < 16; x += 8) px(ctx, C.roofDark, x, y - 3, 1, 3);
  }
  px(ctx, C.white, 0, 0, 16, 3); // snow on the roof
  px(ctx, C.white, 2, 3, 3, 1);
  px(ctx, C.white, 10, 3, 4, 1);
}
function fence(ctx: CanvasRenderingContext2D) {
  snow(ctx);
  px(ctx, C.wood, 2, 4, 3, 11);
  px(ctx, C.wood, 11, 4, 3, 11);
  px(ctx, C.woodLight, 0, 6, 16, 2);
  px(ctx, C.woodLight, 0, 11, 16, 2);
  px(ctx, C.white, 2, 3, 3, 1);
  px(ctx, C.white, 11, 3, 3, 1);
}
function door(ctx: CanvasRenderingContext2D) {
  wall(ctx);
  px(ctx, C.door, 3, 2, 10, 14);
  px(ctx, C.gold, 10, 9, 1, 1);
  // wreath
  px(ctx, C.green, 6, 4, 4, 1);
  px(ctx, C.green, 5, 5, 1, 3);
  px(ctx, C.green, 10, 5, 1, 3);
  px(ctx, C.green, 6, 8, 4, 1);
  px(ctx, C.red, 7, 8, 2, 1);
}
function rock(ctx: CanvasRenderingContext2D) {
  snow(ctx);
  px(ctx, C.rockDark, 3, 7, 11, 7);
  px(ctx, C.rock, 3, 6, 10, 6);
  px(ctx, C.rock, 5, 5, 6, 1);
  px(ctx, C.white, 5, 4, 6, 2);
  px(ctx, C.white, 4, 6, 3, 1);
}
