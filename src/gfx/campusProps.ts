import Phaser from 'phaser';
import { C } from './palette';
import { makeCanvasTexture } from './pixels';

/* Landmarks and Christmas props for the campus: gate arch, fountain, colonnades, tree, snowmen. */

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const STONE = '#f4f0e8';
const SH = '#dcd4c6';
const DK = '#b3a896';
const IRON = '#2b2a33';
const LIGHTS = [C.red, C.gold, '#4fbf6b', '#5ab3e8'];

export const GATE = { w: 144, h: 92, opening: 30 }; // opening = walkable width in px

const FONT3: Record<string, string[]> = {
  V: ['101', '101', '101', '101', '010'], I: ['111', '010', '010', '010', '111'], N: ['1001', '1101', '1011', '1001', '1001'],
  U: ['101', '101', '101', '101', '111'], E: ['111', '100', '110', '100', '111'], R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'], Y: ['101', '101', '010', '010', '010'],
};
function text3(c: Ctx, s: string, x: number, y: number, color: string) {
  let cx = x;
  for (const ch of s) {
    const g = FONT3[ch];
    if (!g) { cx += 3; continue; }
    g.forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') px(c, color, cx + i, y + j); }));
    cx += g[0].length + 1;
  }
}
const textWidth = (s: string) => [...s].reduce((n, ch) => n + (FONT3[ch]?.[0].length ?? 2) + 1, -1);

export function generateCampusProps(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, 'gate', GATE.w, GATE.h, drawGate);
  makeCanvasTexture(scene, 'fountain', 128, 104, drawFountain);
  makeCanvasTexture(scene, 'colonnade', 56, 44, drawColonnade);
  makeCanvasTexture(scene, 'xmas-tree', 72, 104, drawTree);
  makeCanvasTexture(scene, 'snowman', 16, 24, drawSnowman);
  makeCanvasTexture(scene, 'sled-sign', 32, 28, drawSledSign);
  makeCanvasTexture(scene, 'stadium-sign', 40, 30, drawStadiumSign);
}

// Triumphal arch at the main gate (gate.webp / photo.jpg): tall centre arch, two side arches
// with iron gates, paired columns, gold VINUNIVERSITY lettering and garland.
function drawGate(c: Ctx) {
  const { w, h, opening } = GATE;
  const cx = w / 2;
  px(c, 'rgba(100,130,170,0.3)', 4, h - 4, w - 8, 4);
  // side wings
  for (const x of [0, w - 40]) {
    px(c, STONE, x, h - 58, 40, 56);
    px(c, SH, x + 37, h - 58, 3, 56);
    px(c, DK, x, h - 58, 40, 3);
    px(c, '#ffffff', x, h - 59, 40, 1);
    px(c, '#d9b34a', x, h - 54, 40, 1);
    lights(c, x, h - 52, 40);
    // side arch with closed iron gate
    const ax = x + 10;
    px(c, '#3c3f4a', ax, h - 34, 20, 32);
    for (let r = 0; r < 6; r++) px(c, STONE, ax, h - 34 + r, Math.max(0, 6 - r) + 1, 1), px(c, STONE, ax + 19 - (6 - r), h - 34 + r, 7 - r, 1);
    for (let gx = ax + 2; gx < ax + 19; gx += 3) px(c, IRON, gx, h - 28, 1, 26);
    px(c, IRON, ax, h - 20, 20, 1);
    px(c, C.gold, ax + 9, h - 24, 2, 2);
  }
  // centre block
  const bx = cx - 34;
  px(c, STONE, bx, h - 88, 68, 86);
  px(c, SH, bx + 65, h - 88, 3, 86);
  // entablature + lettering + garland
  px(c, DK, bx - 2, h - 88, 72, 3);
  px(c, '#ffffff', bx - 2, h - 89, 72, 1);
  lights(c, bx, h - 85, 68);
  px(c, SH, bx, h - 74, 68, 1);
  text3(c, 'VINUNIVERSITY', Math.round(cx - textWidth('VINUNIVERSITY') / 2), h - 81, '#c99a2e');
  for (let i = 0; i < 60; i++) px(c, '#d9b34a', bx + 4 + i, h - 70 + Math.round(Math.sin(i / 4.8) * 2));
  px(c, '#d9b34a', cx - 3, h - 72, 6, 5);
  px(c, '#2f8f4e', bx + 2, h - 66, 64, 1);
  for (let i = bx + 4; i < bx + 66; i += 8) px(c, C.red, i, h - 65, 2, 2);
  // paired columns either side of the arch
  for (const colX of [bx + 3, bx + 9, bx + 55, bx + 61]) {
    px(c, '#fbf8f2', colX, h - 62, 4, 58);
    px(c, SH, colX + 3, h - 62, 1, 58);
    px(c, DK, colX - 1, h - 63, 6, 2);
    px(c, DK, colX - 1, h - 5, 6, 3);
  }
  // the open centre arch (transparent so the path shows through)
  const ow = opening, ox = cx - ow / 2, top = h - 58;
  c.clearRect(ox, top + ow / 2, ow, h - top - ow / 2);
  for (let r = 0; r <= ow / 2; r++) {
    const half = Math.round(Math.sqrt((ow / 2) ** 2 - (ow / 2 - r) ** 2));
    c.clearRect(cx - half, top + r, half * 2, 1);
  }
  px(c, DK, ox - 1, top + ow / 2, 1, h - top - ow / 2);
  px(c, DK, ox + ow, top + ow / 2, 1, h - top - ow / 2);
  // keystone wreath
  wreath(c, cx, top - 6);
}

function drawFountain(c: Ctx) {
  const cx = 64, cy = 74;
  // basin rim (ellipse) with ice inside
  for (let y = -26; y <= 26; y++) {
    const half = Math.round(Math.sqrt(1 - (y / 26) ** 2) * 60);
    px(c, y > 18 ? DK : STONE, cx - half, cy + y * 0.9, half * 2, 1);
  }
  for (let y = -21; y <= 21; y++) {
    const half = Math.round(Math.sqrt(1 - (y / 21) ** 2) * 53);
    px(c, '#a7d8f0', cx - half, cy + y * 0.9, half * 2, 1);
  }
  px(c, '#d6f1ff', cx - 30, cy - 8, 14, 1);
  px(c, '#d6f1ff', cx + 14, cy + 6, 18, 1);
  px(c, '#ffffff', cx - 58, cy - 23, 116, 1);
  // tiered centre with icicles
  px(c, STONE, cx - 18, cy - 6, 36, 8);
  px(c, DK, cx - 18, cy + 1, 36, 2);
  for (let i = cx - 16; i < cx + 16; i += 3) px(c, '#d6f1ff', i, cy + 3, 1, 3);
  px(c, STONE, cx - 4, cy - 22, 8, 17);
  px(c, SH, cx + 2, cy - 22, 2, 17);
  px(c, STONE, cx - 11, cy - 26, 22, 4);
  px(c, '#ffffff', cx - 11, cy - 27, 22, 1);
  for (let i = cx - 10; i < cx + 10; i += 3) px(c, '#d6f1ff', i, cy - 22, 1, 2);
  // Apollo, arm raised
  px(c, '#fbfbf7', cx - 2, cy - 44, 5, 16);
  px(c, '#fbfbf7', cx - 1, cy - 49, 3, 4);
  px(c, '#fbfbf7', cx + 3, cy - 52, 2, 10);
  px(c, '#fbfbf7', cx - 4, cy - 40, 2, 6);
  px(c, SH, cx + 1, cy - 44, 2, 16);
  px(c, C.red, cx - 2, cy - 50, 3, 1); // a little Santa hat
  px(c, C.red, cx - 1, cy - 52, 2, 2);
  px(c, '#ffffff', cx - 2, cy - 49, 3, 1);
}

function drawColonnade(c: Ctx) {
  // a curved run of columns under a snowy entablature
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = 2 + i * 9;
    const y = 8 + Math.round(Math.sin(t * Math.PI) * 6);
    px(c, 'rgba(100,130,170,0.3)', x - 1, y + 30, 6, 2);
    px(c, '#fbf8f2', x, y + 4, 4, 27);
    px(c, SH, x + 3, y + 4, 1, 27);
    px(c, DK, x - 1, y + 30, 6, 2);
  }
  for (let i = 0; i < 52; i++) {
    const t = i / 51;
    const y = 8 + Math.round(Math.sin(t * Math.PI) * 6);
    px(c, STONE, 1 + i, y, 1, 5);
    px(c, DK, 1 + i, y + 4, 1, 1);
    px(c, '#ffffff', 1 + i, y - 1, 1, 1);
    px(c, LIGHTS[Math.floor(i / 3) % 4], 1 + i, y + 2 + (i % 2), i % 3 === 0 ? 1 : 0, 1);
  }
}

function drawTree(c: Ctx) {
  const W = 72, H = 104;
  px(c, 'rgba(100,130,170,0.35)', 10, H - 6, 52, 5);
  px(c, C.trunk, 32, H - 16, 8, 10);
  const tiers: [number, number][] = [[10, 14], [20, 18], [34, 22], [52, 28]];
  tiers.forEach(([top, h], t) => {
    for (let r = 0; r < h; r++) {
      const w = 10 + t * 10 + r * 2;
      const x = Math.round((W - w) / 2);
      px(c, C.pine, x, top + r, w, 1);
      px(c, C.pineLight, x, top + r, Math.max(2, Math.floor(w / 3)), 1);
    }
    px(c, C.white, W / 2 - 6 - t * 3, top + h - 1, 12 + t * 6, 2);
  });
  // tinsel and baubles
  for (let i = 0; i < 40; i++) {
    const y = 18 + i * 1.8;
    const spread = 6 + (y - 10) * 0.42;
    px(c, C.gold, W / 2 - spread + ((i * 7) % (spread * 2)), y, 2, 1);
  }
  const balls: [number, number, string][] = [
    [30, 18, C.red], [40, 24, '#5ab3e8'], [26, 32, C.gold], [44, 36, C.red], [33, 42, '#5ab3e8'],
    [20, 50, C.red], [50, 48, C.gold], [36, 56, C.red], [24, 64, C.gold], [48, 62, '#5ab3e8'],
    [16, 74, '#5ab3e8'], [56, 74, C.red], [34, 72, C.gold], [42, 78, C.red], [26, 78, C.red],
  ];
  balls.forEach(([x, y, col]) => { px(c, col, x, y, 3, 3); px(c, '#ffffff', x, y, 1, 1); });
  // star
  px(c, C.gold, W / 2 - 1, 0, 2, 11);
  px(c, C.gold, W / 2 - 5, 4, 10, 2);
  px(c, C.gold, W / 2 - 3, 2, 6, 6);
  px(c, '#fff6c8', W / 2 - 1, 4, 2, 2);
  // presents
  const gifts: [number, number, number, string, string][] = [
    [12, H - 12, 10, C.red, C.gold], [24, H - 9, 8, '#3b78c2', C.white], [44, H - 10, 9, '#2f8f4e', C.red], [54, H - 13, 11, C.gold, C.red],
  ];
  gifts.forEach(([x, y, s, body, rib]) => {
    px(c, body, x, y, s, s - 1);
    px(c, rib, x + Math.floor(s / 2) - 1, y, 2, s - 1);
    px(c, rib, x, y + Math.floor(s / 2) - 1, s, 2);
    px(c, rib, x + Math.floor(s / 2) - 3, y - 2, 6, 2);
  });
}

function drawSnowman(c: Ctx) {
  px(c, 'rgba(100,130,170,0.35)', 3, 22, 10, 2);
  const ball = (cx: number, cy: number, r: number) => {
    for (let y = -r; y <= r; y++) {
      const half = Math.round(Math.sqrt(r * r - y * y));
      px(c, '#ffffff', cx - half, cy + y, half * 2, 1);
      px(c, '#d1e0f0', cx + half - 2, cy + y, 2, 1);
    }
  };
  ball(8, 17, 6);
  ball(8, 8, 4);
  px(c, IRON, 4, 0, 8, 1); px(c, IRON, 5, -1, 6, 1); px(c, IRON, 5, 1, 6, 3); // hat
  px(c, IRON, 3, 3, 10, 1);
  px(c, IRON, 6, 7); px(c, IRON, 9, 7);
  px(c, '#f08a24', 8, 9, 3, 1);
  px(c, C.red, 4, 11, 8, 2); px(c, C.red, 9, 13, 2, 3); // scarf
  px(c, IRON, 8, 16); px(c, IRON, 8, 19);
  px(c, C.trunk, 0, 13, 3, 1); px(c, C.trunk, 13, 13, 3, 1);
}

function drawSledSign(c: Ctx) {
  // wooden sign + red sled at the top of the lakeside slope
  px(c, C.woodDark, 6, 10, 2, 16);
  px(c, C.wood, 0, 2, 16, 9);
  px(c, C.woodLight, 1, 3, 14, 1);
  px(c, C.white, 0, 1, 16, 2);
  for (let i = 0; i < 5; i++) px(c, C.white, 3 + i * 2, 9 - i, 2, 1); // a little slope icon
  px(c, C.red, 18, 20, 13, 3);
  px(c, C.redDark, 18, 23, 13, 1);
  px(c, IRON, 17, 25, 15, 1);
  px(c, IRON, 30, 22, 2, 3);
  px(c, C.white, 19, 19, 10, 1);
}

function drawStadiumSign(c: Ctx) {
  px(c, IRON, 4, 12, 2, 18); px(c, IRON, 34, 12, 2, 18);
  px(c, '#1f4f9e', 0, 2, 40, 12);
  px(c, '#ffffff', 0, 1, 40, 2);
  lights(c, 0, 4, 40);
  // snowball + target icon
  for (let y = -3; y <= 3; y++) { const h = Math.round(Math.sqrt(9 - y * y)); px(c, C.red, 14 - h, 9 + y, h * 2, 1); }
  px(c, '#ffffff', 13, 8, 2, 2);
  px(c, '#ffffff', 24, 7, 4, 4);
}

function lights(c: Ctx, x: number, y: number, w: number) {
  for (let i = 1; i < w - 1; i += 3) px(c, LIGHTS[Math.floor(i / 3) % LIGHTS.length], x + i, y + ((i / 3) % 2));
}
function wreath(c: Ctx, cx: number, y: number) {
  px(c, '#2f8f4e', cx - 3, y, 7, 2);
  px(c, '#2f8f4e', cx - 4, y + 2, 2, 4);
  px(c, '#2f8f4e', cx + 3, y + 2, 2, 4);
  px(c, '#2f8f4e', cx - 3, y + 6, 7, 2);
  px(c, C.red, cx - 1, y + 6, 3, 3);
  px(c, C.gold, cx - 2, y + 1, 1, 1);
  px(c, C.red, cx + 2, y + 3, 1, 1);
}
