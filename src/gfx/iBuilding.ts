import Phaser from 'phaser';

export interface IBuildingPalette { CREAM: number; SHADE: number; DEEP: number; WIN: number; WIN_L: number; SNOW: number }
/** Bright snowy morning (Chinh's bird photo). */
export const I_DAY: IBuildingPalette = { CREAM: 0xf1e8d4, SHADE: 0xdccfb4, DEEP: 0xc4b494, WIN: 0x5d6f88, WIN_L: 0x8fa8c6, SNOW: 0xffffff };
/** Moonlit evening with warm lit windows (Nam's aura farm). */
export const I_NIGHT: IBuildingPalette = { CREAM: 0x8c8fa8, SHADE: 0x6f7290, DEEP: 0x5c5e7a, WIN: 0xe0a83e, WIN_L: 0xffd77a, SNOW: 0xc9d6ea };

/**
 * The I Building as seen from the plaza: long wings with corner pavilions, a central block that
 * steps up in tiers to a tall shaft, a columned lantern and the spire with its gold star.
 * Drawn in a 960 px wide frame with the tower axis at x = 560; move the Graphics to shift it.
 */
export function drawIBuilding(g: Phaser.GameObjects.Graphics, GROUND: number, pal: IBuildingPalette = I_DAY): void {
  const CX = 560;
  const { CREAM, SHADE, DEEP, WIN, WIN_L, SNOW } = pal;
  // facade block lit from the left: right edge in shade, snow along the top ledge
  const block = (x: number, y: number, w: number, h: number, ledge = 4) => {
    g.fillStyle(DEEP).fillRect(x - ledge, y - 4, w + ledge * 2, 6); // cornice
    g.fillStyle(CREAM).fillRect(x, y + 2, w, h - 2);
    g.fillStyle(SHADE).fillRect(x + w - Math.max(6, Math.round(w * 0.14)), y + 2, Math.max(6, Math.round(w * 0.14)), h - 2);
    g.fillStyle(SNOW).fillRect(x - ledge, y - 7, w + ledge * 2, 3);
  };
  const windows = (x0: number, x1: number, y: number, rows: number, dx = 14, w = 6, h = 10, dy = 24) => {
    for (let r = 0; r < rows; r++) for (let x = x0; x + w <= x1; x += dx) {
      g.fillStyle(WIN).fillRect(x, y + r * dy, w, h);
      g.fillStyle(WIN_L).fillRect(x, y + r * dy, w, 3);
      g.fillStyle(SNOW).fillRect(x - 1, y + r * dy + h, w + 2, 2); // snow on the sill
    }
  };

  // wings and corner pavilions
  block(240, 352, 640, GROUND - 352, 2);
  windows(252, 446, 368, 4, 14, 6, 10, 24);
  windows(676, 868, 368, 4, 14, 6, 10, 24);
  for (const px of [292, 778]) {
    block(px, 316, 60, GROUND - 316);
    windows(px + 8, px + 56, 330, 5, 14, 6, 12, 26);
    block(px + 18, 292, 24, 24, 2); // small tower on the pavilion
    g.fillStyle(WIN).fillRect(px + 27, 298, 6, 12);
    g.fillStyle(DEEP).fillRect(px + 24, 280, 12, 10);
    g.fillStyle(SNOW).fillRect(px + 22, 278, 16, 3);
    g.fillStyle(DEEP).fillRect(px + 29, 270, 2, 8);
  }

  // central block and the tiers stepping up
  block(CX - 110, 296, 220, GROUND - 296, 6);
  windows(CX - 98, CX + 104, 312, 4, 16, 6, 12, 22);
  block(CX - 86, 266, 172, 30, 6);
  windows(CX - 74, CX + 80, 274, 1, 16, 6, 12);
  // rooftop shrubs on the tier ledges, dusted with snow
  for (const sx of [CX - 104, CX + 88]) { g.fillStyle(0x2f6b45).fillRect(sx, 284, 16, 10); g.fillStyle(SNOW).fillRect(sx, 283, 16, 3); }
  block(CX - 64, 236, 128, 30, 6);
  windows(CX - 54, CX + 58, 244, 1, 16, 6, 12);
  for (const sx of [CX - 80, CX + 66]) { g.fillStyle(0x2f6b45).fillRect(sx, 254, 14, 10); g.fillStyle(SNOW).fillRect(sx, 253, 14, 3); }
  block(CX - 42, 186, 84, 50, 4);
  windows(CX - 32, CX + 36, 196, 2, 16, 6, 10, 20);
  block(CX - 30, 150, 60, 36, 4);
  // arched window on the upper shaft
  g.fillStyle(WIN).fillRect(CX - 7, 160, 14, 20).fillRect(CX - 5, 157, 10, 3);
  g.fillStyle(WIN_L).fillRect(CX - 5, 160, 10, 4);
  // columned lantern
  g.fillStyle(DEEP).fillRect(CX - 22, 146, 44, 4);
  g.fillStyle(CREAM).fillRect(CX - 18, 118, 36, 28);
  for (let x = CX - 14; x < CX + 14; x += 8) g.fillStyle(0x8a99b0).fillRect(x, 122, 4, 20);
  g.fillStyle(SHADE).fillRect(CX + 12, 118, 6, 28);
  g.fillStyle(SNOW).fillRect(CX - 24, 143, 48, 3);
  // cap, drum, spire and the gold star
  g.fillStyle(DEEP).fillRect(CX - 20, 112, 40, 6);
  g.fillStyle(SNOW).fillRect(CX - 20, 109, 40, 3);
  g.fillStyle(CREAM).fillRect(CX - 12, 96, 24, 13);
  g.fillStyle(SHADE).fillRect(CX + 6, 96, 6, 13);
  g.fillStyle(SNOW).fillRect(CX - 14, 93, 28, 3);
  g.fillStyle(CREAM).fillRect(CX - 5, 70, 10, 23);
  g.fillStyle(SHADE).fillRect(CX + 2, 70, 3, 23);
  g.fillStyle(DEEP).fillRect(CX - 2, 54, 4, 16);
  g.fillStyle(0xf2c14e).fillRect(CX - 6, 46, 12, 6).fillRect(CX - 3, 42, 6, 12).fillRect(CX - 1, 40, 2, 16);
  g.fillStyle(0xfff3c4).fillRect(CX - 2, 46, 2, 2);

  // entrance portico: columns, a Christmas wreath, campus banners, snowy steps
  g.fillStyle(DEEP).fillRect(CX - 56, 398, 112, 6);
  g.fillStyle(SNOW).fillRect(CX - 56, 395, 112, 3);
  g.fillStyle(0x3a4a66).fillRect(CX - 48, 404, 96, GROUND - 404 - 10);
  for (let x = CX - 48; x <= CX + 44; x += 23) g.fillStyle(0xfffaf0).fillRect(x, 404, 6, GROUND - 404 - 10);
  g.fillStyle(0x2f8f4e).fillCircle(CX, 380, 11);
  g.fillStyle(CREAM).fillCircle(CX, 380, 6);
  g.fillStyle(0xd23b3b).fillRect(CX - 4, 388, 8, 4).fillRect(CX - 7, 370, 3, 3).fillRect(CX + 5, 374, 3, 3).fillRect(CX - 9, 382, 3, 3);
  [[CX - 92, 0xf2c14e], [CX - 74, 0x3d7fc2], [CX + 66, 0xd23b3b], [CX + 84, 0x2fa3a0]].forEach(([x, c]) => {
    g.fillStyle(c).fillRect(x, 404, 10, 36);
    g.fillStyle(0xffffff, 0.5).fillRect(x + 2, 410, 6, 3);
  });
  for (let i = 0; i < 3; i++) {
    g.fillStyle(i % 2 ? 0xd8e4f0 : 0xeef4fb).fillRect(CX - 60 - i * 8, GROUND - 10 + i * 4, 120 + i * 16, 4);
  }

  // festive lights along the wing rooflines
  const bulbs = [0xd23b3b, 0xf2c14e, 0x2fa35a, 0x5aa9e6];
  for (let x = 246, i = 0; x < 876; x += 12, i++) {
    if (x > CX - 116 && x < CX + 116) continue;
    g.fillStyle(bulbs[i % 4]).fillRect(x, 352 + (i % 2) * 2, 3, 3);
  }

  // cypress trees in front of the wings, like the real plaza
  for (const x of [372, 396, 420, 446, 666, 692, 716, 742]) {
    const h = 46 + ((x * 7) % 16);
    g.fillStyle(0x1f5a38).fillRect(x - 6, GROUND - h + 8, 12, h - 8).fillRect(x - 4, GROUND - h + 2, 8, 6).fillRect(x - 2, GROUND - h - 2, 4, 4);
    g.fillStyle(0x2f8f4e).fillRect(x - 6, GROUND - h + 8, 4, h - 12);
    g.fillStyle(SNOW).fillRect(x - 2, GROUND - h - 2, 4, 2).fillRect(x - 4, GROUND - h + 2, 8, 2).fillRect(x - 6, GROUND - h + 16, 5, 2);
  }
}
