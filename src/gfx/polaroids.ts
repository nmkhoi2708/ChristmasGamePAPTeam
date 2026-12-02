import Phaser from 'phaser';
import { C } from './palette';
import { makeCanvasTexture, outlineCanvas } from './pixels';
import { RARITIES, type Rarity } from '../game/polaroids';

/* The Memory Board on the campus (a cork board on two posts beside the giant tree) and the card back. */

export const BOARD_KEY = 'memory-board';
export const BOARD_W = 36;
export const BOARD_H = 40;
/** Card back texture for a rarity (blue common, green rare, purple epic, yellow legendary). */
export const cardBackKey = (r: Rarity) => `polaroid-back-${r}`;
export const CARD_W = 96;
export const CARD_H = 116;

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

export function generatePolaroidArt(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, BOARD_KEY, BOARD_W, BOARD_H, drawBoard);
  for (const r of Object.keys(RARITIES) as Rarity[]) makeCanvasTexture(scene, cardBackKey(r), CARD_W, CARD_H, (c) => drawBack(c, r));
}

function drawBoard(c: Ctx) {
  const W = BOARD_W;
  // posts
  for (const x of [5, W - 8]) {
    px(c, C.woodDark, x, 14, 3, BOARD_H - 15);
    px(c, C.woodLight, x, 14, 1, BOARD_H - 15);
    px(c, C.snow, x - 1, BOARD_H - 3, 5, 2); // snow heaped at the foot
  }
  // frame + cork
  px(c, C.woodDark, 1, 6, W - 2, 22);
  px(c, C.wood, 2, 7, W - 4, 20);
  px(c, '#c9925a', 3, 8, W - 6, 18);
  // cork speckles
  const specks = [[5, 10], [9, 22], [14, 9], [20, 24], [27, 11], [30, 20], [17, 16], [6, 18], [24, 17]];
  for (const [x, y] of specks) px(c, '#a8723f', x, y);
  // snow on the top of the frame
  px(c, C.snow, 1, 5, W - 2, 2);
  px(c, C.sparkle, 4, 5, 3, 1); px(c, C.sparkle, 22, 5, 4, 1);
  // little polaroids pinned at angles (white frame, photo, red pin)
  const cards: [number, number, string][] = [[5, 10, '#5ab3e8'], [13, 12, '#7fd18b'], [21, 9, '#f2c14e'], [28, 13, '#e88a8a'], [9, 19, '#b07af5'], [19, 19, '#5ab3e8']];
  for (const [x, y, photo] of cards) {
    px(c, '#f8f6f0', x, y, 6, 7);
    px(c, photo, x + 1, y + 1, 4, 4);
    px(c, C.red, x + 2, y - 1, 2, 1);
  }
  // holly bow in the middle of the top
  const cx = Math.floor(W / 2);
  px(c, C.pineLight, cx - 5, 2, 4, 3); px(c, C.pine, cx + 1, 2, 4, 3);
  px(c, C.red, cx - 1, 2, 2, 2); px(c, C.redDark, cx - 1, 4, 2, 1);
  outlineCanvas(c, BOARD_W, BOARD_H);
}

function drawBack(c: Ctx, rarity: Rarity) {
  const W = CARD_W, H = CARD_H;
  const col = RARITIES[rarity];
  // the polaroid frame, back side: cream card with a festive pattern panel
  px(c, '#efe7d6', 0, 0, W, H);
  px(c, '#d9ceb8', 0, H - 2, W, 2);
  px(c, col.back, 6, 6, W - 12, H - 12);
  // diagonal candy stripes
  for (let y = 6; y < H - 6; y++) for (let x = 6; x < W - 6; x++) {
    if (((x + y) >> 3) % 2 === 0) px(c, col.stripe, x, y);
  }
  // inner border + corner stars
  c.strokeStyle = col.trim;
  c.lineWidth = 2;
  c.strokeRect(10, 10, W - 20, H - 20);
  for (const [x, y] of [[14, 14], [W - 17, 14], [14, H - 17], [W - 17, H - 17]]) {
    px(c, col.trim, x, y - 1, 1, 3); px(c, col.trim, x - 1, y, 3, 1);
  }
  // round badge for the "?" (drawn as text on top in the board scene)
  c.fillStyle = '#0b1626';
  c.beginPath();
  c.arc(W / 2, H / 2, 22, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = col.trim;
  c.beginPath();
  c.arc(W / 2, H / 2, 22, 0, Math.PI * 2);
  c.stroke();
}

// ---- the card pack you tear open after a game -------------------------------------------
export const PACK_W = 100;
export const PACK_H = 150;
/** Where the pack tears (px from the top, before the jagged offsets). */
export const PACK_TEAR_Y = 20;
export const PACK_TOP_KEY = 'pack-top';
export const PACK_BODY_KEY = 'pack-body';
/** Jagged rip line: extra px below PACK_TEAR_Y for each column (same for the strip and the body). */
const RIP = Array.from({ length: PACK_W }, (_, x) => [0, 1, 2, 3, 2, 1][x % 6] + ((x * 7) % 5 === 0 ? 1 : 0));

/** Draws the whole foil pack, then splits it along the rip into the strip you tear off and the body. */
export function generatePackArt(scene: Phaser.Scene): void {
  const full = document.createElement('canvas');
  full.width = PACK_W; full.height = PACK_H;
  const c = full.getContext('2d')!;
  drawPack(c);
  const cut = (x: number) => PACK_TEAR_Y + RIP[x];
  makeCanvasTexture(scene, PACK_TOP_KEY, PACK_W, PACK_TEAR_Y + 4, (t) => {
    for (let x = 0; x < PACK_W; x++) t.drawImage(full, x, 0, 1, cut(x), x, 0, 1, cut(x));
  });
  makeCanvasTexture(scene, PACK_BODY_KEY, PACK_W, PACK_H - PACK_TEAR_Y, (t) => {
    for (let x = 0; x < PACK_W; x++) t.drawImage(full, x, cut(x), 1, PACK_H - cut(x), x, cut(x) - PACK_TEAR_Y, 1, PACK_H - cut(x));
  });
}

function drawPack(c: Ctx) {
  const W = PACK_W, H = PACK_H;
  const RED = '#c8243a', RED_D = '#8f1527', RED_L = '#e64a5c', GOLD = '#f2c14e', GOLD_D = '#b98a1e';
  // body foil
  px(c, RED, 2, 8, W - 4, H - 16);
  for (let y = 8; y < H - 8; y += 6) px(c, RED_L, 2, y, W - 4, 1); // fine foil ribs
  px(c, RED_D, W - 8, 8, 6, H - 16); // shaded right side
  px(c, RED_L, 2, 8, 3, H - 16);
  // diagonal shine
  for (let y = 8; y < H - 8; y++) {
    const x = Math.round(70 - (y - 8) * 0.55);
    if (x > 2 && x < W - 12) px(c, 'rgba(255,255,255,0.35)', x, y, 5, 1);
  }
  // crimped seals top and bottom (gold, with ridges and a zigzag edge)
  for (const [y0, flip] of [[0, false], [H - 9, true]] as [number, boolean][]) {
    px(c, GOLD, 0, y0 + (flip ? 0 : 2), W, 7);
    for (let x = 0; x < W; x += 3) px(c, GOLD_D, x, y0 + (flip ? 0 : 2), 1, 7);
    for (let x = 0; x < W; x++) {
      const z = x % 4 < 2 ? 1 : 0;
      if (flip) px(c, GOLD, x, y0 + 7, 1, 1 + z); else px(c, GOLD, x, y0 + 1 - z, 1, 1 + z);
    }
  }
  // "tear here" dashes + little notch triangle on the left
  for (let x = 6; x < W - 6; x += 6) px(c, '#fff6e6', x, PACK_TEAR_Y - 3, 3, 1);
  px(c, '#fff6e6', 2, PACK_TEAR_Y - 4, 2, 3);
  // emblem: a gold-ringed badge with a little polaroid and a snowflake
  const cx = W / 2, cy = 74;
  c.fillStyle = '#0b1626'; c.beginPath(); c.arc(cx, cy, 22, 0, Math.PI * 2); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 22, 0, Math.PI * 2); c.stroke();
  px(c, '#f8f6f0', cx - 9, cy - 12, 18, 22);
  px(c, '#5ab3e8', cx - 7, cy - 10, 14, 13);
  px(c, '#e8f1fb', cx - 7, cy, 14, 3);
  // a tiny Christmas tree in the photo
  for (let i = 0; i < 4; i++) px(c, '#2f8f4e', cx - 1 - i, cy - 8 + i * 2, 2 + i * 2, 2);
  px(c, '#6b4329', cx - 1, cy, 2, 1);
  px(c, GOLD, cx - 1, cy - 9, 2, 1);
  // ribbon band near the bottom (text goes on it in the scene)
  px(c, GOLD, 2, 108, W - 4, 14);
  px(c, GOLD_D, 2, 121, W - 4, 1);
  // sparkles
  for (const [x, y] of [[14, 34], [84, 46], [20, 98], [80, 96]]) { px(c, GOLD, x, y - 1, 1, 3); px(c, GOLD, x - 1, y, 3, 1); }
}
