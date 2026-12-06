import Phaser from 'phaser';
import { C } from './palette';
import { makeCanvasTexture } from './pixels';

/**
 * Full-size campus trees, drawn as sprites (not 16px tiles) so the canopy stands over the player:
 * you can walk under them. Hanoi's campus trees stay green in winter, so the broadleaf ones keep
 * their leaves under a cap of snow.
 */
export const TREE_KEYS = { broadA: 'tree-broad-a', broadB: 'tree-broad-b', pine: 'tree-pine' } as const;
/** Where the trunk meets the ground, measured from the texture's bottom edge (px). */
export const TREE_FOOT = 3;

type Shape = (x: number, y: number) => boolean;
type Ctx = CanvasRenderingContext2D;

const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

/** Paints a foliage shape: dark outline, shading from the top-left, snow lying on every upward edge. */
function foliage(c: Ctx, w: number, h: number, inside: Shape, tones: { line: string; dark: string; mid: string; light: string }) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    let col: string = tones.mid;
    if (edge) col = tones.line;
    else if (!inside(x, y - 2)) col = C.white;
    else if (!inside(x, y - 3) && hash(x, y) < 0.6) col = hash(y, x) < 0.5 ? C.white : C.snowShade;
    else if (!inside(x + 2, y + 2) || !inside(x + 1, y + 3)) col = tones.dark;
    else if (!inside(x - 2, y - 3) || hash(x, y) < 0.08) col = tones.light;
    else if (hash(x + 7, y) < 0.12) col = tones.dark;
    px(c, col, x, y);
  }
}

const shadow = (c: Ctx, cx: number, bottom: number, rx: number) => {
  c.fillStyle = 'rgba(110,140,185,0.35)';
  for (let j = 0; j < 4; j++) {
    const half = Math.round(rx * Math.sqrt(1 - ((j - 1.5) / 2) ** 2));
    c.fillRect(cx - half, bottom - 4 + j, half * 2, 1);
  }
};

const LEAVES = { line: '#1c3b2e', dark: '#2c5c3f', mid: '#3d7a4e', light: '#5c9e60' };
const LEAVES_B = { line: '#20402b', dark: '#35633a', mid: '#4a8549', light: '#6aa85c' };
const NEEDLES = { line: '#123323', dark: '#18502f', mid: '#1f6b3a', light: '#2f8f4e' };

function trunk(c: Ctx, x: number, top: number, bottom: number) {
  px(c, '#3e2a1d', x - 1, top, 4, bottom - top);
  px(c, '#6b4a33', x, top, 2, bottom - top);
  px(c, '#86603f', x, top, 1, bottom - top - 1);
  px(c, '#3e2a1d', x - 2, bottom - 1, 6, 1); // roots
}

const inCircles = (circles: [number, number, number][]): Shape => (x, y) =>
  circles.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r);

export function makeTreeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(TREE_KEYS.pine)) return;
  // Round shade tree, like the ones lining the campus roads (32 x 42)
  makeCanvasTexture(scene, TREE_KEYS.broadA, 32, 42, (c) => {
    shadow(c, 16, 42, 11);
    trunk(c, 15, 22, 40);
    foliage(c, 32, 42, inCircles([[16, 12, 10], [9, 18, 7], [23, 18, 7], [16, 21, 8], [12, 9, 6], [21, 10, 6]]), LEAVES);
  });
  // Taller, lighter tree with a split crown (30 x 44)
  makeCanvasTexture(scene, TREE_KEYS.broadB, 30, 44, (c) => {
    shadow(c, 15, 44, 10);
    trunk(c, 14, 24, 42);
    px(c, '#3e2a1d', 10, 22, 4, 1); px(c, '#3e2a1d', 17, 21, 4, 1); // branches
    foliage(c, 30, 44, inCircles([[10, 13, 7], [20, 11, 8], [15, 6, 6], [8, 21, 5], [22, 20, 6], [15, 17, 7]]), LEAVES_B);
  });
  // Snowy pine with low skirts (26 x 44)
  makeCanvasTexture(scene, TREE_KEYS.pine, 26, 44, (c) => {
    shadow(c, 13, 44, 9);
    trunk(c, 12, 32, 42);
    const tiers: [number, number, number][] = [[1, 12, 5], [9, 22, 8], [17, 33, 12]]; // [top, bottom, half width at bottom]
    const inside: Shape = (x, y) => tiers.some(([t, b, hw]) => y >= t && y < b && Math.abs(x + 0.5 - 13) <= 1 + (hw * (y - t)) / (b - t));
    foliage(c, 26, 44, inside, NEEDLES);
    px(c, C.gold, 12, 0, 2, 1); // a star on top, it's Christmas
  });
}
