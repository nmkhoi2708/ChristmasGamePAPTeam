import Phaser from 'phaser';
import { drawPixels, makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, LOOKS, drawChibi } from './chibi';
import { decodeLand, MAP_H, MAP_W } from '../game/postcards';
import { generatePostcards } from './postcards';

export const CHAU_KEY = 'chau';
export const CHAU_PORTRAIT = 'chau-portrait';
export const CHAU_PROPS = 'chau-props';
export const WORLD_MAP = 'world-map';

/**
 * Chau in the shared chibi style (from Khoi's photo).
 * Frame 0 facing you, frame 1 looking off to the side (her photo pose), frame 2 cheering.
 */
export function generateChau(scene: Phaser.Scene): void {
  const tex = makeCanvasTexture(scene, CHAU_KEY, CHIBI_W * 3, CHIBI_H, (ctx) => {
    drawChibi(ctx, LOOKS.chau, 'down', 'idle', 0, 0);
    drawChibi(ctx, LOOKS.chau, 'side', 'idle', CHIBI_W, 0);
    drawChibi(ctx, LOOKS.chau, 'down', 'sixA', CHIBI_W * 2, 0);
  });
  for (let i = 0; i < 3; i++) tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H);
  makeCanvasTexture(scene, CHAU_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.chau, 'down', 'idle', 0, 0));
  generateProps(scene);
  generatePostcards(scene);
}

const PAL: Record<string, string> = {
  o: '#2b1b3d', w: '#ffffff', g: '#cdd5e3', r: '#e23b3b', R: '#a8253a', y: '#f2c14e', Y: '#c48a2a',
  b: '#c47c3e', B: '#7a4524', c: '#5ab3e8', C: '#2a6fa8', G: '#2fa35a', p: '#ff8fb0', s: '#f4f8ff',
};

/** Her rolling suitcase (covered in stickers) and a signpost of Christmas destinations, side by side: 26 x 24. */
function generateProps(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, CHAU_PROPS, 26, 24, (ctx) => drawPixels(ctx, [
    '..............ssss........',
    '.............oooooooo.....',
    '.............oRRRRRRRo....',
    '.............oRwwRRRRRo...',
    '.....ooo.....oRRRRRRRo....',
    '....o...o....ooooooooo....',
    '....o...o.......oBo.......',
    '..oooooooooo...oCCCCCCo...',
    '..orrrrrrrro..oCwwCCCCo...',
    '..orryyrrrRo...oCCCCCCo...',
    '..orryyrrrRo....oBo.......',
    '..orrrrcrrRo...oGGGGGGo...',
    '..orprrccrRo..oGGwwGGGo...',
    '..orpprrrrRo...oGGGGGGo...',
    '..orrrrrrGRo....oBo.......',
    '..oRRRRRRRRo....oBo.......',
    '..orrrrrrrRo....oBo.......',
    '..oryrrrrrRo....oBo.......',
    '..orrrrrrrRo....oBo.......',
    '..oooooooooo...sobos......',
    '...oo....oo...ssssssss....',
    '...oo....oo...............',
    '..........................',
    '..........................',
  ], PAL));

  // the world map: snowy land on a deep winter sea, with a faint graticule
  const land = decodeLand();
  makeCanvasTexture(scene, WORLD_MAP, MAP_W, MAP_H, (ctx) => {
    ctx.fillStyle = '#1f4a7a'; ctx.fillRect(0, 0, MAP_W, MAP_H);
    // soft lighter sea near the coasts
    ctx.fillStyle = '#2a5d92';
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      if (land[y][x]) continue;
      let near = false;
      for (let d = -3; d <= 3 && !near; d++) near = !!(land[y][x + d] || land[y + d]?.[x]);
      if (near) ctx.fillRect(x, y, 1, 1);
    }
    // graticule every 30 degrees (dotted), equator a bit stronger
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let lon = 30; lon < 360; lon += 30) { const x = Math.round(lon / 0.4); for (let y = 0; y < MAP_H; y += 3) ctx.fillRect(x, y, 1, 1); }
    for (let lat = 60; lat >= -30; lat -= 30) { const y = Math.round((75 - lat) / 0.4); for (let x = 0; x < MAP_W; x += lat === 0 ? 2 : 3) ctx.fillRect(x, y, 1, 1); }
    // land with a shaded southern-east edge and a dark coastline
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      if (!land[y][x]) continue;
      const coast = !land[y - 1]?.[x] || !land[y + 1]?.[x] || !land[y][x - 1] || !land[y][x + 1];
      const shade = !land[y + 1]?.[x] || !land[y][x + 1] || !land[y + 2]?.[x];
      ctx.fillStyle = coast ? '#9fb6d4' : shade ? '#d6e2f1' : (x * 7 + y * 13) % 53 === 0 ? '#ffffff' : '#eef3fa';
      ctx.fillRect(x, y, 1, 1);
    }
  });

  // map pin (9 x 14), the true-spot star (11 x 11), and a tiny flying sleigh (18 x 9)
  makeCanvasTexture(scene, 'map-pin', 9, 14, (ctx) => drawPixels(ctx, [
    '..ooooo..',
    '.orrrrro.',
    'orrwrrrRo',
    'orwwrrrRo',
    'orrrrrrRo',
    'orrrrrRRo',
    '.oRRRRRo.',
    '..oRRRo..',
    '...ogo...',
    '...ogo...',
    '...ogo...',
    '....o....',
    '....o....',
    '.........',
  ], PAL));
  makeCanvasTexture(scene, 'map-star', 11, 11, (ctx) => drawPixels(ctx, [
    '.....o.....',
    '....oyo....',
    '....oyo....',
    'ooooyyyoooo',
    'oyyyywyyyyo',
    '.oyyywyyYo.',
    '..oyyyyYo..',
    '.oyyyoyyYo.',
    '.oyYo.oYYo.',
    'oyYo...oYo.',
    'ooo.....oo.',
  ], PAL));
  makeCanvasTexture(scene, 'map-sleigh', 18, 9, (ctx) => drawPixels(ctx, [
    '..........o.o.....',
    '.........oBoBo....',
    '..o.......oBBBo.o.',
    '.oro......oBBBBoBo',
    'orrro.....oBo.oBo.',
    'orrrrrrro.oBo.....',
    '.orrrrrro.........',
    '.oyyyyyyyo........',
    '..ooooooo.........',
  ], PAL));
}
