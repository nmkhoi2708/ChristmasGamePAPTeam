import type Phaser from 'phaser';
import { makeCanvasTexture, outlineCanvas } from './pixels';

/*
 * The 14 story items (zerefLore TOKENS) as 24x24 pixel icons, for the "item obtained" guide screen
 * (scenes/GuideScene.ts). Texture key: itemKey(token id).
 */

export const ITEM_SIZE = 24;
export const itemKey = (id: string) => `item-${id}`;

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
/** Paper colours shared by the sheet-like items. */
const PAPER = '#f6f1e4', PAPER_SHADE = '#d9cfb8', LINE = '#9fb3c8';

const DRAW: Record<string, (c: Ctx) => void> = {
  // Zeref's old Wow Week notebook: navy spiral notebook with a label
  notebook(c) {
    px(c, '#1e3a66', 5, 3, 15, 19);
    px(c, '#2f5a99', 6, 4, 13, 17);
    px(c, '#f4f4f4', 9, 7, 8, 4);
    px(c, '#2b1b3d', 10, 8, 6, 1); px(c, '#2b1b3d', 10, 10, 4, 1);
    for (let y = 5; y < 21; y += 3) { px(c, '#c7d3e0', 3, y, 4, 1); px(c, '#ffffff', 3, y, 1, 1); }
    px(c, '#f2c14e', 16, 17, 2, 3); // bookmark ribbon
  },
  // Banh chung: square cake wrapped in green leaves, tied with bamboo string
  banhchung(c) {
    px(c, '#1f6b3a', 3, 4, 18, 17);
    px(c, '#2f8f4e', 4, 5, 16, 15);
    px(c, '#4fb36b', 5, 6, 6, 5); px(c, '#4fb36b', 13, 13, 5, 5);
    px(c, '#e8d29a', 11, 4, 2, 17); px(c, '#e8d29a', 3, 11, 18, 2);
    px(c, '#c9a85c', 11, 11, 2, 2);
    px(c, '#e8d29a', 9, 1, 2, 3); px(c, '#e8d29a', 13, 1, 2, 3); // the bow loops
  },
  // Quan's field report: a clipboard with a snow chart
  report(c) {
    px(c, '#8a5a3b', 4, 3, 16, 19);
    px(c, PAPER, 5, 5, 14, 16);
    px(c, '#7d8894', 9, 2, 6, 3); px(c, '#c7d3e0', 10, 3, 4, 1);
    for (let y = 8; y < 13; y += 2) px(c, LINE, 7, y, 10, 1);
    const pts = [[7, 19], [9, 17], [11, 18], [13, 15], [15, 16], [17, 14]];
    for (const [x, y] of pts) px(c, '#d23b3b', x, y, 2, 1);
  },
  // Santa Robin print: a photo of a red-breasted robin in a Santa hat
  robin(c) {
    px(c, '#f8f6f0', 2, 3, 20, 18);
    px(c, '#5ab3e8', 4, 5, 16, 11);
    px(c, '#e8f1fb', 4, 13, 16, 3);
    px(c, '#6b4329', 9, 8, 7, 5); // body
    px(c, '#d23b3b', 9, 10, 4, 3); // red breast
    px(c, '#6b4329', 15, 9, 3, 2); // tail
    px(c, '#2b1b3d', 10, 9, 1, 1); px(c, '#f2c14e', 8, 10, 1, 1); // eye, beak
    px(c, '#d23b3b', 10, 6, 4, 2); px(c, '#ffffff', 9, 8, 5, 1); px(c, '#ffffff', 14, 5, 1, 1); // Santa hat
    px(c, '#d9ceb8', 2, 20, 20, 1);
  },
  // Nam's aura shades
  shades(c) {
    px(c, '#2b1b3d', 2, 9, 20, 2);
    px(c, '#111018', 3, 10, 8, 6); px(c, '#111018', 13, 10, 8, 6);
    px(c, '#3d3a52', 4, 11, 6, 4); px(c, '#3d3a52', 14, 11, 6, 4);
    px(c, '#ffffff', 5, 11, 2, 1); px(c, '#ffffff', 15, 11, 2, 1); px(c, '#9fd6f2', 5, 12, 1, 1);
    px(c, '#2b1b3d', 1, 9, 1, 3); px(c, '#2b1b3d', 22, 9, 1, 3);
  },
  // Long's setlist: a taped sheet with notes and song lines
  setlist(c) {
    px(c, PAPER, 5, 3, 14, 19);
    px(c, PAPER_SHADE, 5, 21, 14, 1);
    px(c, '#f2c14e', 9, 2, 6, 3); // tape
    px(c, '#2b1b3d', 7, 7, 1, 4); px(c, '#2b1b3d', 6, 10, 2, 2); px(c, '#2b1b3d', 8, 7, 2, 1); // a note
    for (let y = 8; y < 20; y += 3) px(c, '#5a7bd6', 11, y, 6, 1);
    px(c, '#d23b3b', 7, 14, 3, 1); px(c, '#d23b3b', 7, 17, 3, 1);
  },
  // Huy's 67 sticker pack
  stickers(c) {
    px(c, '#f29ec0', 3, 3, 18, 18);
    px(c, '#ffd1e3', 4, 4, 16, 16);
    // "6"
    px(c, '#f2c14e', 6, 7, 4, 1); px(c, '#f2c14e', 6, 7, 1, 9); px(c, '#f2c14e', 6, 11, 4, 1); px(c, '#f2c14e', 9, 11, 1, 5); px(c, '#f2c14e', 6, 15, 4, 1);
    // "7"
    px(c, '#f2c14e', 12, 7, 6, 1); px(c, '#f2c14e', 16, 8, 2, 2); px(c, '#f2c14e', 15, 10, 2, 2); px(c, '#f2c14e', 14, 12, 2, 4);
    px(c, '#d23b3b', 17, 17, 2, 2); px(c, '#5ab3e8', 5, 17, 2, 2); // little round stickers
  },
  // Duy (D)'s banner sketch: a sheet with a pencil scribble, pencil on top
  sketch(c) {
    px(c, PAPER, 3, 5, 17, 15);
    px(c, PAPER_SHADE, 3, 19, 17, 1);
    const curve = [[5, 14], [6, 12], [8, 11], [10, 12], [11, 14], [13, 15], [15, 13], [16, 10], [17, 9]];
    for (const [x, y] of curve) px(c, '#5e6873', x, y, 2, 1);
    px(c, '#d23b3b', 6, 7, 8, 2); // the banner shape
    // pencil
    px(c, '#f2c14e', 14, 17, 7, 2); px(c, '#e8c9a0', 12, 17, 2, 2); px(c, '#2b1b3d', 11, 17, 1, 2); px(c, '#d86b8a', 21, 17, 1, 2);
  },
  // Bach's stage blueprint: blue sheet with a white grid and plan
  blueprint(c) {
    px(c, '#2f6fd6', 2, 4, 20, 16);
    for (let x = 4; x < 21; x += 4) px(c, '#5a8fe0', x, 4, 1, 16);
    for (let y = 6; y < 20; y += 4) px(c, '#5a8fe0', 2, y, 20, 1);
    px(c, '#ffffff', 6, 9, 12, 1); px(c, '#ffffff', 6, 9, 1, 7); px(c, '#ffffff', 17, 9, 1, 7); px(c, '#ffffff', 6, 15, 12, 1);
    px(c, '#ffffff', 9, 12, 6, 1);
    px(c, '#1e4a9a', 20, 4, 2, 16); px(c, '#9fc2ff', 20, 4, 1, 16); // rolled edge
  },
  // Jimmy's Matcha KitKat: green wrapper with a red band
  kitkat(c) {
    px(c, '#2f8f4e', 2, 7, 20, 10);
    px(c, '#7fd18b', 2, 7, 20, 2);
    px(c, '#d23b3b', 7, 9, 10, 6);
    px(c, '#ffffff', 8, 11, 2, 2); px(c, '#ffffff', 11, 10, 1, 4); px(c, '#ffffff', 13, 11, 2, 2); // "K·K" logo
    px(c, '#1f6b3a', 1, 8, 1, 8); px(c, '#1f6b3a', 22, 8, 1, 8); // crimped ends
    px(c, '#bfe8c6', 3, 15, 3, 1);
  },
  // Hieu's J floor card: a key card with a big J and a chip
  floorcard(c) {
    px(c, '#f4f4f4', 3, 5, 18, 14);
    px(c, '#c8102e', 3, 5, 18, 4);
    px(c, '#f2c14e', 5, 11, 4, 3); px(c, '#c9a85c', 6, 12, 2, 1); // chip
    px(c, '#1e3a66', 15, 10, 3, 1); px(c, '#1e3a66', 16, 10, 2, 6); px(c, '#1e3a66', 12, 15, 5, 1); px(c, '#1e3a66', 12, 13, 1, 3); // J
    px(c, '#ffffff', 5, 6, 6, 1);
    px(c, '#d1e0f0', 3, 18, 18, 1);
  },
  // Duy's sealed courier bag: a brown satchel with a red wax seal
  courier(c) {
    px(c, '#8a5a3b', 3, 9, 18, 12);
    px(c, '#a8714c', 3, 9, 18, 6); // flap
    px(c, '#6b4329', 3, 15, 18, 1);
    px(c, '#d23b3b', 10, 13, 4, 4); px(c, '#9e2a2a', 11, 14, 2, 2); // seal
    px(c, '#6b4329', 6, 3, 2, 7); px(c, '#6b4329', 16, 3, 2, 7); px(c, '#6b4329', 6, 3, 12, 2); // strap
  },
  // Chau's team postcard: a card with a stamp and a few lines
  postcard(c) {
    px(c, '#fff6e6', 2, 5, 20, 14);
    px(c, '#e8d9b8', 2, 18, 20, 1);
    px(c, '#d23b3b', 16, 7, 4, 5); px(c, '#ffffff', 17, 8, 2, 3); // stamp
    px(c, LINE, 12, 6, 1, 11); // divider
    for (let y = 9; y < 17; y += 2) px(c, '#5a7bd6', 4, y, 7, 1);
    px(c, '#5a7bd6', 14, 14, 6, 1); px(c, '#5a7bd6', 14, 16, 5, 1);
  },
  // Chi Anh's wrapped guidebook: a red present-wrapped book with a gold bow
  guidebook(c) {
    px(c, '#d23b3b', 3, 6, 18, 15);
    px(c, '#e85a5a', 4, 7, 16, 4);
    px(c, '#f2c14e', 11, 6, 2, 15); px(c, '#f2c14e', 3, 12, 18, 2);
    px(c, '#f2c14e', 7, 2, 4, 4); px(c, '#f2c14e', 13, 2, 4, 4); px(c, '#fff3c4', 8, 3, 2, 2); px(c, '#fff3c4', 14, 3, 2, 2);
    px(c, '#9e2a2a', 3, 20, 18, 1);
  },
};

export function generateItemArt(scene: Phaser.Scene): void {
  for (const [id, draw] of Object.entries(DRAW)) {
    makeCanvasTexture(scene, itemKey(id), ITEM_SIZE, ITEM_SIZE, (c) => {
      draw(c);
      outlineCanvas(c, ITEM_SIZE, ITEM_SIZE);
    });
  }
}
