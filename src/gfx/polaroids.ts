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
