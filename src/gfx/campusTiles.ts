import Phaser from 'phaser';
import { C } from './palette';
import { makeCanvasTexture } from './pixels';

export const TILE = 16;
export const CAMPUS_TILES_KEY = 'campus-tiles';

/**
 * Tile ids, must match TILE in scripts/gen-campus-map.mjs (gid = index + 1).
 * PATH, ROAD, PLAZA and ICE each take 16 slots: base + 4-bit edge mask
 * (1 = up, 2 = right, 4 = down, 8 = left). A set bit means "lawn on that side",
 * so the tile draws a snow bank (or a snowy shore for ice) on that edge.
 */
export const T = {
  LAWN: 0, LAWN_TUFT: 1, LAWN_SPARKLE: 2, LAWN_SHADE: 3,
  FOREST: 4, FOREST2: 5, PITCH: 6, TRACK: 7, HEDGE: 8, BLOCK: 9,
  PINE: 10, ROUND_TREE: 11, CYPRESS: 12, SHRUB: 13, LAMP: 14, BENCH: 15,
  PATH: 16, ROAD: 32, PLAZA: 48, ICE: 64, TRACK_RING: 80,
  /** Campus border fence: base + mask of neighbouring fence tiles (1 up, 2 right, 4 down, 8 left). */
  FENCE: 96,
} as const;

type Ctx = CanvasRenderingContext2D;
const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
// Small deterministic noise so tiles have texture but stay identical every run
const hash = (a: number, b: number, s: number) => {
  let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

export function generateCampusTiles(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, CAMPUS_TILES_KEY, 16 * TILE, 7 * TILE, (ctx) => {
    const at = (i: number, draw: (c: Ctx) => void) => {
      ctx.save();
      ctx.translate((i % 16) * TILE, Math.floor(i / 16) * TILE);
      draw(ctx);
      ctx.restore();
    };
    at(T.LAWN, (c) => lawn(c, 1));
    at(T.LAWN_TUFT, (c) => { lawn(c, 2); tufts(c); });
    at(T.LAWN_SPARKLE, (c) => { lawn(c, 3); sparkle(c, 8, 6); sparkle(c, 3, 12); });
    at(T.LAWN_SHADE, (c) => { lawn(c, 4); px(c, C.snowShade, 2, 9, 7, 2); px(c, C.snowShade, 4, 8, 3, 1); });
    at(T.FOREST, (c) => forest(c, 0));
    at(T.FOREST2, (c) => forest(c, 1));
    at(T.PITCH, pitch);
    at(T.TRACK, track);
    at(T.HEDGE, hedge);
    at(T.BLOCK, (c) => px(c, '#ff00ff', 0, 0, 16, 16));
    at(T.PINE, pine);
    at(T.ROUND_TREE, roundTree);
    at(T.CYPRESS, cypress);
    at(T.SHRUB, shrub);
    at(T.LAMP, lamp);
    at(T.BENCH, bench);
    for (let m = 0; m < 16; m++) {
      at(T.PATH + m, (c) => { paving(c); banks(c, m); });
      at(T.ROAD + m, (c) => { road(c); banks(c, m, true); });
      at(T.PLAZA + m, (c) => { plaza(c); banks(c, m); });
      at(T.ICE + m, (c) => { ice(c, m); shore(c, m); });
      at(T.TRACK_RING + m, (c) => { track(c); lanes(c, m); });
      at(T.FENCE + m, (c) => fence(c, m));
    }
  });
}

// ---- ground ----------------------------------------------------------------------------
function lawn(c: Ctx, s: number) {
  px(c, C.snow, 0, 0, 16, 16);
  for (let i = 0; i < 6; i++) px(c, C.snowShade, Math.floor(hash(i, s, 1) * 15), Math.floor(hash(i, s, 2) * 16), 2, 1);
}
function tufts(c: Ctx) {
  const g = '#6f9a6a', gd = '#4f7a52';
  [[3, 6], [10, 3], [12, 11], [5, 12]].forEach(([x, y]) => {
    px(c, gd, x, y, 1, 2); px(c, g, x + 1, y - 1, 1, 3); px(c, gd, x + 2, y, 1, 2);
  });
}
function sparkle(c: Ctx, x: number, y: number) {
  px(c, C.sparkle, x, y - 1); px(c, C.sparkle, x - 1, y, 3, 1); px(c, C.sparkle, x, y + 1);
}
function forest(c: Ctx, v: number) {
  px(c, '#24533d', 0, 0, 16, 16);
  // two overlapping snowy pine crowns per tile so the edge of the map reads as dense woods
  const crowns = v ? [[4, 2], [12, 9]] : [[11, 1], [3, 9]];
  crowns.forEach(([cx, cy]) => {
    for (let r = 0; r < 7; r++) {
      const w = 2 + r;
      px(c, r % 2 ? '#2f6b4c' : '#1d4733', cx - Math.floor(w / 2), cy + r, w, 1);
    }
    px(c, C.white, cx - 1, cy, 2, 1);
    px(c, C.white, cx - 2, cy + 3, 2, 1);
    px(c, C.snowShade, cx + 1, cy + 5, 2, 1);
  });
}
function pitch(c: Ctx) {
  px(c, '#a9cfa6', 0, 0, 16, 16);
  px(c, '#9bc398', 0, 0, 8, 16);
  for (let i = 0; i < 9; i++) px(c, C.white, Math.floor(hash(i, 7, 3) * 16), Math.floor(hash(i, 7, 4) * 16), 1, 1);
}
function track(c: Ctx) {
  px(c, '#b8644f', 0, 0, 16, 16);
  for (let i = 0; i < 8; i++) px(c, '#a85a47', Math.floor(hash(i, 8, 3) * 16), Math.floor(hash(i, 8, 4) * 16), 1, 1);
  for (let i = 0; i < 6; i++) px(c, C.white, Math.floor(hash(i, 9, 3) * 16), Math.floor(hash(i, 9, 4) * 16), 2, 1);
}
/** White lane line along the track's edges, with snow just outside. */
function lanes(c: Ctx, m: number) {
  const L = '#f3e9e4';
  if (m & 1) { px(c, C.snow, 0, 0, 16, 1); px(c, L, 0, 2, 16, 1); }
  if (m & 4) { px(c, L, 0, 13, 16, 1); px(c, C.snow, 0, 15, 16, 1); }
  if (m & 8) { px(c, C.snow, 0, 0, 1, 16); px(c, L, 2, 0, 1, 16); }
  if (m & 2) { px(c, L, 13, 0, 1, 16); px(c, C.snow, 15, 0, 1, 16); }
}
function hedge(c: Ctx) {
  px(c, '#2f6b4c', 0, 3, 16, 12);
  px(c, C.white, 0, 2, 16, 3);
  px(c, '#24533d', 0, 13, 16, 2);
}
function paving(c: Ctx) {
  px(c, '#d6cec2', 0, 0, 16, 16);
  // offset brick courses
  for (let y = 3; y < 16; y += 4) px(c, '#c3b9ab', 0, y, 16, 1);
  for (let y = 0; y < 16; y += 4) for (let x = (y / 4) % 2 ? 2 : 6; x < 16; x += 8) px(c, '#c3b9ab', x, y, 1, 3);
  // light dusting of snow
  [[3, 1], [11, 6], [6, 13], [14, 10]].forEach(([x, y]) => px(c, C.white, x, y, 2, 1));
}
function road(c: Ctx) {
  px(c, '#868d99', 0, 0, 16, 16);
  for (let i = 0; i < 10; i++) px(c, '#7a818c', Math.floor(hash(i, 5, 1) * 16), Math.floor(hash(i, 5, 2) * 16), 1, 1);
  // slushy tyre tracks
  px(c, '#a8afba', 4, 0, 1, 16);
  px(c, '#a8afba', 11, 0, 1, 16);
  px(c, C.white, 0, 7, 2, 1);
  px(c, C.white, 9, 13, 2, 1);
}
function plaza(c: Ctx) {
  // the real plaza has big pale slabs with dark grey bands (see I_building.webp)
  px(c, '#e6ddcd', 0, 0, 16, 16);
  px(c, '#d2c7b4', 0, 0, 8, 8);
  px(c, '#d2c7b4', 8, 8, 8, 8);
  px(c, '#8f8a86', 0, 15, 16, 1);
  px(c, '#8f8a86', 15, 0, 1, 16);
  [[4, 3], [12, 11]].forEach(([x, y]) => px(c, C.white, x, y, 2, 1));
}
function banks(c: Ctx, m: number, curb = false) {
  const edge = curb ? '#b9bfc8' : '#bcb2a3';
  if (m & 1) { px(c, C.snow, 0, 0, 16, 2); px(c, edge, 0, 2, 16, 1); }
  if (m & 4) { px(c, C.snowShade, 0, 14, 16, 1); px(c, C.snow, 0, 15, 16, 1); px(c, edge, 0, 13, 16, 1); }
  if (m & 8) { px(c, C.snow, 0, 0, 2, 16); px(c, edge, 2, 0, 1, 16); }
  if (m & 2) { px(c, C.snow, 14, 0, 2, 16); px(c, edge, 13, 0, 1, 16); }
}
function ice(c: Ctx, m: number) {
  px(c, '#a7d8f0', 0, 0, 16, 16);
  const s = m + 11;
  px(c, '#d6f1ff', Math.floor(hash(1, s, 1) * 10), Math.floor(hash(1, s, 2) * 14), 5, 1);
  px(c, '#d6f1ff', Math.floor(hash(2, s, 1) * 12), Math.floor(hash(2, s, 2) * 14), 3, 1);
  px(c, '#86c2e3', Math.floor(hash(3, s, 1) * 12), Math.floor(hash(3, s, 2) * 14), 4, 1);
}
function shore(c: Ctx, m: number) {
  if (m & 1) { px(c, C.snow, 0, 0, 16, 3); px(c, C.snowDeep, 0, 3, 16, 1); }
  if (m & 4) { px(c, C.snowDeep, 0, 12, 16, 1); px(c, C.snow, 0, 13, 16, 3); }
  if (m & 8) { px(c, C.snow, 0, 0, 3, 16); px(c, C.snowDeep, 3, 0, 1, 16); }
  if (m & 2) { px(c, C.snowDeep, 12, 0, 1, 16); px(c, C.snow, 13, 0, 3, 16); }
}

// ---- decor (transparent background, drawn over the ground layer) ------------------------
function pine(c: Ctx) {
  px(c, 'rgba(120,150,190,0.35)', 3, 14, 10, 2); // shadow
  px(c, C.trunk, 7, 12, 2, 3);
  const tiers: [number, number][] = [[1, 4], [4, 4], [7, 5]];
  tiers.forEach(([top, h], t) => {
    for (let r = 0; r < h; r++) {
      const w = 3 + t * 2 + r * 2;
      const x = Math.round((16 - w) / 2);
      px(c, C.pine, x, top + r, w, 1);
      px(c, C.pineLight, x, top + r, Math.max(1, Math.floor(w / 3)), 1);
    }
    px(c, C.white, 6 - t, top + h - 1, 3 + t, 1);
  });
  px(c, C.white, 7, 1, 2, 1);
}
function roundTree(c: Ctx) {
  // bare winter tree with snow on the branches, like the campus' broadleaf trees
  px(c, 'rgba(120,150,190,0.35)', 3, 14, 10, 2);
  px(c, '#6b5444', 7, 9, 2, 6);
  const crown = '#7e8f7a', crownD = '#5f705d';
  for (let y = 1; y < 11; y++) {
    const half = Math.round(Math.sqrt(Math.max(0, 25 - (y - 5.5) ** 2)) * 1.25);
    px(c, crownD, 8 - half, y, half * 2, 1);
    px(c, crown, 8 - half + 1, y, Math.max(1, half - 1), 1);
  }
  [[4, 2], [9, 1], [11, 4], [3, 6], [7, 4], [10, 7], [5, 9]].forEach(([x, y]) => px(c, C.white, x, y, 3, 1));
}
function cypress(c: Ctx) {
  px(c, 'rgba(120,150,190,0.35)', 5, 14, 6, 2);
  px(c, C.trunk, 7, 13, 2, 2);
  for (let y = 0; y < 13; y++) {
    const w = y < 3 ? 2 + y : y > 10 ? 6 : 6;
    px(c, y % 3 ? '#1f5a38' : '#2b744a', 8 - Math.ceil(w / 2), y, w, 1);
  }
  px(c, C.white, 7, 0, 2, 1);
  // fairy lights
  [[6, 3, C.red], [9, 5, C.gold], [6, 7, '#5ab3e8'], [9, 9, C.red], [7, 11, C.gold]].forEach(([x, y, col]) => px(c, col as string, x as number, y as number));
}
function shrub(c: Ctx) {
  px(c, 'rgba(120,150,190,0.35)', 3, 13, 10, 2);
  px(c, '#2f6b4c', 3, 8, 10, 6);
  px(c, '#3d8059', 4, 7, 8, 2);
  px(c, C.white, 4, 6, 8, 2);
  px(c, C.white, 3, 8, 2, 1);
  px(c, C.red, 6, 10); px(c, C.red, 10, 11); px(c, C.red, 8, 12);
}
function lamp(c: Ctx) {
  px(c, '#2b2a33', 7, 4, 2, 11);
  px(c, '#2b2a33', 5, 14, 6, 2);
  px(c, '#2b2a33', 5, 1, 6, 1);
  px(c, '#fff3b0', 6, 2, 4, 3);
  px(c, C.white, 5, 0, 6, 1);
  px(c, C.red, 6, 7, 4, 2); // ribbon
  px(c, C.red, 5, 9, 2, 2); px(c, C.red, 9, 9, 2, 2);
}
function bench(c: Ctx) {
  px(c, C.woodDark, 2, 9, 12, 2);
  px(c, C.wood, 2, 6, 12, 2);
  px(c, C.white, 2, 5, 12, 1);
  px(c, '#2b2a33', 3, 11, 1, 3); px(c, '#2b2a33', 12, 11, 1, 3);
}

/**
 * Snowy wooden picket fence with red-and-white posts (candy-cane colours).
 * Rails run toward every side that has another fence tile (mask bits as in T.FENCE).
 */
function fence(c: Ctx, m: number) {
  const W1 = C.wood, WD = C.woodDark, WL = C.woodLight;
  const shadow = 'rgba(120,150,190,0.35)';
  const horiz = (m & 2) || (m & 8) || !(m & 5); // lone tiles draw a short horizontal run
  const vert = (m & 1) || (m & 4);
  if (horiz) {
    const x0 = m & 8 ? 0 : 5, x1 = m & 2 ? 16 : 11;
    px(c, shadow, x0, 13, x1 - x0, 2);
    // two rails with snow on top
    px(c, W1, x0, 6, x1 - x0, 2); px(c, WD, x0, 7, x1 - x0, 1); px(c, C.white, x0, 5, x1 - x0, 1);
    px(c, W1, x0, 10, x1 - x0, 2); px(c, WD, x0, 11, x1 - x0, 1); px(c, C.white, x0, 9, x1 - x0, 1);
    // pickets
    for (let x = x0 + 1; x < x1; x += 4) {
      if (x >= 6 && x <= 9) continue; // the post is there
      px(c, WL, x, 4, 2, 10); px(c, WD, x + 1, 4, 1, 10); px(c, C.white, x, 3, 2, 1);
    }
  }
  if (vert) {
    // seen from above: a single rail running up/down with snow along it
    const y0 = m & 1 ? 0 : 5, y1 = m & 4 ? 16 : 12;
    px(c, shadow, 9, y0, 2, y1 - y0);
    px(c, W1, 6, y0, 4, y1 - y0); px(c, WD, 9, y0, 1, y1 - y0); px(c, C.white, 6, y0, 2, y1 - y0);
  }
  // centre post, candy-cane striped, with a snow cap
  px(c, shadow, 6, 13, 5, 2);
  for (let y = 3; y < 14; y++) px(c, Math.floor(y / 2) % 2 ? C.red : C.white, 6, y, 4, 1);
  px(c, C.redDark, 9, 3, 1, 11);
  px(c, C.white, 5, 2, 6, 2);
}
