import Phaser from 'phaser';
import { C } from './palette';
import { makeCanvasTexture, outlineCanvas } from './pixels';

/*
 * Christmas market on the front lawns: the red stage north of the fountain (Long's spot)
 * and the wooden market booths. Same flat 3-tone pixel style as campusProps.ts.
 */
type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const LIGHTS = [C.red, C.gold, '#4fbf6b', '#5ab3e8'];
const IRON = '#2b2a33';

/** Stage footprint is 9 x 5 tiles; the backdrop rises above it. */
export const STAGE_TEX = { w: 144, h: 128, skirt: 12 };
export const BOOTH_TEX = { w: 48, h: 50 };
export const BOOTH_KINDS = 10;

// Tiny 3x5 font for the signs
const F: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'], I: ['111', '010', '010', '010', '111'], K: ['101', '110', '100', '110', '101'],
  L: ['100', '100', '100', '100', '111'], M: ['10001', '11011', '10101', '10001', '10001'], N: ['1001', '1101', '1011', '1001', '1001'],
  O: ['010', '101', '101', '101', '010'], P: ['110', '101', '110', '100', '100'], R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'], U: ['101', '101', '101', '101', '111'],
  W: ['10001', '10001', '10101', '11011', '10001'], X: ['101', '101', '010', '101', '101'], Y: ['101', '101', '010', '010', '010'],
  '!': ['1', '1', '1', '0', '1'],
};
export const pixelTextW = (s: string) => [...s].reduce((n, ch) => n + (F[ch]?.[0].length ?? 2) + 1, -1);
export function pixelText(c: Ctx, s: string, x: number, y: number, color: string) {
  let cx = x;
  for (const ch of s) {
    const g = F[ch];
    if (!g) { cx += 3; continue; }
    g.forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') px(c, color, cx + i, y + j); }));
    cx += g[0].length + 1;
  }
}

export function generateMarket(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, 'xmas-stage', STAGE_TEX.w, STAGE_TEX.h, drawStage);
  for (let k = 0; k < BOOTH_KINDS; k++) makeCanvasTexture(scene, `booth-${k}`, BOOTH_TEX.w, BOOTH_TEX.h, (c) => drawBooth(c, k));
}

// ---- stage -------------------------------------------------------------------------------
function drawStage(c: Ctx) {
  const { w, h, skirt } = STAGE_TEX;
  const floorTop = 44; // back edge of the deck
  // shadow
  px(c, 'rgba(100,130,170,0.35)', 2, h - 4, w - 4, 4);
  // truss: two towers and a top beam, holding the backdrop
  for (const x of [4, w - 12]) {
    px(c, '#8a93a6', x, 4, 8, floorTop - 2);
    for (let y = 6; y < floorTop; y += 6) { px(c, '#5e6678', x + 1, y, 6, 1); px(c, '#5e6678', x + 1 + ((y / 6) % 2) * 5, y + 1, 1, 4); }
    px(c, '#b9c1d2', x, 4, 1, floorTop - 2);
  }
  px(c, '#8a93a6', 4, 2, w - 8, 6);
  px(c, '#b9c1d2', 4, 2, w - 8, 1);
  for (let x = 8; x < w - 8; x += 6) px(c, '#5e6678', x, 4, 1, 3);
  // spotlights hanging off the top beam
  [20, 44, 72, 100, 124].forEach((x, i) => {
    px(c, IRON, x - 3, 8, 6, 5);
    px(c, LIGHTS[i % 4], x - 2, 12, 4, 2);
  });
  // backdrop: deep red curtain frame around a night-sky Christmas panel
  const bx = 14, by = 14, bw = w - 28, bh = floorTop - by + 2;
  px(c, '#8f1f2a', bx, by, bw, bh);
  for (let x = bx; x < bx + bw; x += 4) px(c, '#b02a35', x, by, 2, bh);
  const pxl = bx + 10, pyl = by + 3, pw = bw - 20, ph = bh - 5;
  px(c, '#16294a', pxl, pyl, pw, ph);
  px(c, '#1f3b66', pxl, pyl + ph - 6, pw, 6);
  // snow hills + little trees on the panel
  for (let x = 0; x < pw; x++) { const hy = Math.round(3 + Math.sin(x / 9) * 2); px(c, '#e8f1fb', pxl + x, pyl + ph - hy, 1, hy); }
  for (const tx of [pxl + 8, pxl + pw - 12]) {
    for (let r = 0; r < 12; r++) px(c, C.pineLight, tx + 2 - Math.floor(r / 2), pyl + ph - 16 + r, 1 + r, 1);
    px(c, C.gold, tx + 2, pyl + ph - 17, 1, 1);
  }
  // stars + snowflakes
  for (let i = 0; i < 22; i++) px(c, i % 4 === 0 ? C.gold : '#ffffff', pxl + 3 + ((i * 37) % (pw - 6)), pyl + 2 + ((i * 13) % (ph - 12)));
  // MERRY XMAS banner
  const t = 'MERRY XMAS!';
  const tw = pixelTextW(t);
  px(c, C.gold, pxl + (pw - tw) / 2 - 3, pyl + 5, tw + 6, 9);
  px(c, '#c99a2e', pxl + (pw - tw) / 2 - 3, pyl + 13, tw + 6, 1);
  pixelText(c, t, Math.round(pxl + (pw - tw) / 2), pyl + 7, '#8f1f2a');
  // curtain swags at the top corners
  for (let r = 0; r < 10; r++) { px(c, '#c92f3c', bx, by + r, 12 - r, 1); px(c, '#c92f3c', bx + bw - 12 + r, by + r, 12 - r, 1); }
  // garland + lights along the top of the backdrop
  for (let x = bx; x < bx + bw; x++) px(c, C.green, x, by - 1 + Math.round(Math.sin(x / 5)), 1, 2);
  for (let x = bx + 2; x < bx + bw; x += 4) px(c, LIGHTS[(x / 4) % 4 | 0], x, by + 2 + Math.round(Math.sin(x / 5)), 1, 1);

  // deck: red boards, lighter toward the front
  const deckH = h - skirt - floorTop - 4;
  for (let y = 0; y < deckH; y++) {
    const col = y % 6 === 5 ? '#a82432' : y < deckH / 2 ? '#c92f3c' : '#d93a46';
    px(c, col, 2, floorTop + y, w - 4, 1);
  }
  for (let x = 10; x < w - 4; x += 16) px(c, '#b02a35', x, floorTop, 1, deckH);
  // star decal in the middle of the deck
  const sx = w / 2, sy = floorTop + deckH / 2 + 2;
  px(c, C.gold, sx - 1, sy - 6, 2, 12); px(c, C.gold, sx - 6, sy - 1, 12, 2); px(c, C.gold, sx - 3, sy - 3, 6, 6);
  // speakers on the front corners + small trees at the back corners
  for (const x of [4, w - 18]) {
    px(c, IRON, x, h - skirt - 30, 14, 22);
    px(c, '#4a4956', x + 1, h - skirt - 29, 12, 1);
    for (const [cy2, r] of [[h - skirt - 23, 4], [h - skirt - 13, 3]] as const) {
      for (let y = -r; y <= r; y++) { const hw = Math.round(Math.sqrt(r * r - y * y)); px(c, '#5e5d6c', x + 7 - hw, cy2 + y, hw * 2, 1); }
      px(c, '#15141c', x + 6, cy2 - 1, 2, 2);
    }
  }
  for (const x of [20, w - 34]) {
    for (let r = 0; r < 18; r++) px(c, r % 6 < 3 ? C.pineLight : C.pine, x + 7 - Math.floor(r / 2.4), floorTop - 6 + r, 1 + Math.floor(r / 1.2), 1);
    px(c, C.gold, x + 6, floorTop - 8, 2, 2);
    [[x + 4, floorTop + 2], [x + 9, floorTop + 6], [x + 3, floorTop + 9]].forEach(([a, b], i) => px(c, LIGHTS[i], a, b, 1, 1));
  }
  // front skirt: red with gold trim and a row of bulbs, steps in the middle
  const sy0 = h - skirt - 4;
  px(c, '#9e2a35', 2, sy0, w - 4, skirt);
  px(c, C.gold, 2, sy0, w - 4, 2);
  px(c, '#c99a2e', 2, sy0 + 2, w - 4, 1);
  for (let x = 6; x < w - 4; x += 5) px(c, LIGHTS[(x / 5) % 4 | 0], x, sy0 + 5 + ((x / 5) % 2), 2, 2);
  for (let i = 0; i < 3; i++) px(c, i % 2 ? '#a82432' : '#c92f3c', w / 2 - 14 + i * 0, sy0 + 3 + i * 3, 28, 3);
  px(c, '#e8f1fb', 2, sy0 - 1, w - 4, 1); // a dusting of snow on the deck edge
  outlineCanvas(c, w, h);
}

// ---- booths ---------------------------------------------------------------------------------
const AWNINGS: [string, string][] = [
  [C.red, '#ffffff'], ['#2f8f4e', '#ffffff'], [C.red, '#2f8f4e'], ['#3b78c2', '#ffffff'], [C.gold, C.red],
];
const SIGNS = ['COCOA', 'GINGER', 'BAUBLE', 'NUTS', 'SCARF', 'BANH MI', 'CANDY', 'COOKIE', 'CANDLE', 'TREES'];

function drawBooth(c: Ctx, kind: number) {
  const { w, h } = BOOTH_TEX;
  const [a1, a2] = AWNINGS[kind % AWNINGS.length];
  px(c, 'rgba(100,130,170,0.35)', 1, h - 3, w - 2, 3);
  // back wall (wood planks) + posts
  px(c, C.wood, 3, 14, w - 6, h - 24);
  for (let x = 3; x < w - 3; x += 5) px(c, C.woodDark, x, 14, 1, h - 24);
  px(c, C.woodDark, 2, 12, 3, h - 14); px(c, C.woodDark, w - 5, 12, 3, h - 14);
  // hanging goods on the back wall
  goods(c, kind, 'wall');
  // counter
  const cy = h - 16;
  px(c, C.woodLight, 1, cy, w - 2, 3);
  px(c, '#ffffff', 1, cy - 1, w - 2, 1);
  px(c, C.wood, 2, cy + 3, w - 4, 10);
  for (let x = 4; x < w - 4; x += 6) px(c, C.woodDark, x, cy + 3, 1, 10);
  px(c, C.woodDark, 2, cy + 12, w - 4, 1);
  goods(c, kind, 'counter');
  // striped awning with a scalloped edge
  for (let y = 4; y < 14; y++) for (let x = 0; x < w; x++) px(c, Math.floor(x / 6) % 2 ? a2 : a1, x, y);
  for (let x = 0; x < w; x += 6) { px(c, Math.floor(x / 6) % 2 ? a2 : a1, x + 1, 14, 4, 2); px(c, Math.floor(x / 6) % 2 ? a2 : a1, x + 2, 16, 2, 1); }
  px(c, 'rgba(0,0,0,0.12)', 0, 12, w, 2);
  px(c, '#ffffff', 0, 3, w, 2); // snow on top
  for (let x = 2; x < w; x += 7) px(c, '#ffffff', x, 5, 3, 1);
  // sign board on the roof
  const s = SIGNS[kind];
  const tw = pixelTextW(s);
  px(c, C.woodDark, w / 2 - tw / 2 - 3, 0, tw + 6, 8);
  px(c, '#f4e6c8', w / 2 - tw / 2 - 2, 1, tw + 4, 6);
  pixelText(c, s, Math.round(w / 2 - tw / 2), 2, C.redDark);
  // fairy lights along the awning edge
  for (let x = 2; x < w - 1; x += 4) px(c, LIGHTS[(x / 4) % 4 | 0], x, 17 + ((x / 4) % 2), 1, 1);
  outlineCanvas(c, w, h);
}

function goods(c: Ctx, kind: number, where: 'wall' | 'counter') {
  const cy = BOOTH_TEX.h - 16;
  const row = (n: number, fn: (x: number, i: number) => void) => { for (let i = 0; i < n; i++) fn(6 + i * Math.floor(36 / (n - 1 || 1)), i); };
  switch (kind) {
    case 0: // hot chocolate: big pot on the back, mugs on the counter
      if (where === 'wall') { px(c, '#5e6678', 30, 20, 12, 9); px(c, '#8a93a6', 30, 20, 12, 1); for (const x of [32, 36, 40]) px(c, '#ffffff', x, 17, 1, 2); }
      else row(5, (x) => { px(c, '#ffffff', x, cy - 5, 4, 4); px(c, '#6b3a22', x + 1, cy - 5, 2, 1); px(c, '#ffffff', x + 4, cy - 4, 1, 2); });
      break;
    case 1: // gingerbread men
      row(where === 'wall' ? 4 : 5, (x) => {
        const y = where === 'wall' ? 19 : cy - 6;
        px(c, '#b86b32', x + 1, y, 3, 2); px(c, '#b86b32', x, y + 2, 5, 2); px(c, '#b86b32', x, y + 4, 2, 2); px(c, '#b86b32', x + 3, y + 4, 2, 2);
        px(c, '#ffffff', x + 1, y + 3, 3, 1);
      });
      break;
    case 2: // ornaments
      row(6, (x, i) => {
        const y = where === 'wall' ? 18 + (i % 2) * 4 : cy - 4;
        if (where === 'wall') px(c, '#d8dee8', x + 1, 14, 1, y - 14);
        px(c, LIGHTS[i % 4], x, y, 4, 4); px(c, '#ffffff', x, y, 1, 1);
      });
      break;
    case 3: // roasted chestnuts: brazier with glow
      if (where === 'wall') { px(c, '#2b2a33', 8, 22, 14, 6); px(c, '#f08a24', 9, 21, 12, 2); px(c, '#9e2a2a', 10, 23, 2, 1); }
      else for (let i = 0; i < 12; i++) px(c, i % 2 ? '#6b3a22' : '#8a5a3b', 6 + (i % 6) * 6, cy - 3 - Math.floor(i / 6) * 2, 3, 2);
      break;
    case 4: // scarves hanging
      if (where === 'wall') row(5, (x, i) => { const col = [C.red, '#2f8f4e', C.gold, '#3b78c2', '#ffffff'][i]; px(c, col, x, 16, 4, 10); px(c, 'rgba(0,0,0,0.15)', x + 3, 16, 1, 10); px(c, '#ffffff', x, 25, 4, 1); });
      else row(4, (x, i) => px(c, [C.red, '#2f8f4e', C.gold, '#3b78c2'][i], x, cy - 3, 7, 3));
      break;
    case 5: // banh mi
      if (where === 'wall') { px(c, '#5e6678', 8, 20, 10, 8); px(c, '#f08a24', 9, 21, 8, 1); }
      else row(4, (x) => { px(c, '#e3a85a', x, cy - 3, 9, 3); px(c, '#f6c77e', x + 1, cy - 3, 7, 1); px(c, '#4fbf6b', x + 2, cy - 1, 4, 1); });
      break;
    case 6: // candy canes
      row(where === 'wall' ? 6 : 7, (x) => {
        const y = where === 'wall' ? 17 : cy - 8;
        for (let j = 0; j < 7; j++) px(c, j % 2 ? '#ffffff' : C.red, x, y + 1 + j, 1, 1);
        px(c, C.red, x, y, 3, 1); px(c, '#ffffff', x + 2, y + 1, 1, 1);
      });
      break;
    case 7: // cookies (round, with icing)
      row(where === 'wall' ? 4 : 6, (x, i) => { const y = where === 'wall' ? 19 : cy - 3; px(c, '#d9a35c', x, y, 4, 3); px(c, ['#ffffff', C.red, '#4fbf6b'][i % 3], x + 1, y, 2, 1); });
      break;
    case 8: // candles
      row(6, (x, i) => {
        const y = where === 'wall' ? 20 : cy - 6;
        px(c, ['#ffffff', C.red, '#2f8f4e'][i % 3], x, y, 3, 5); px(c, C.gold, x + 1, y - 2, 1, 2);
      });
      break;
    default: // tiny potted trees
      row(where === 'wall' ? 3 : 4, (x) => {
        const y = where === 'wall' ? 16 : cy - 9;
        for (let r = 0; r < 7; r++) px(c, C.pineLight, x + 3 - Math.floor(r / 2), y + r, 1 + r, 1);
        px(c, '#9e2a2a', x + 1, y + 7, 5, 2); px(c, C.gold, x + 3, y - 1, 1, 1);
      });
  }
}
