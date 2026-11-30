import Phaser from 'phaser';
import { C } from './palette';
import { makeCanvasTexture } from './pixels';
import { TILE } from './campusTiles';

/*
 * Pixel-art VinUni buildings, drawn in code in a 3/4 top-down view.
 *
 * Each building fills its footprint (the tiles the player cannot walk on). The texture is
 * the snowy roof (footprint shifted up by the wall height) plus the front facade, so it
 * sticks out above the footprint by `wall` pixels. Place it with origin (0, 1) at the
 * footprint's bottom-left corner.
 *
 * Looks are based on the reference photos in the project's VinUni folder and on aerial
 * shots: white neoclassical stone, arched ground-floor windows, columns, and the 108 m
 * I tower with its golden sun. M, P, T, U and Q/R/S follow VinUni's expansion renders.
 */

type Ctx = CanvasRenderingContext2D;
type RoofKind = 'plain' | 'solar' | 'garden' | 'barrel' | 'glass';

interface Spec {
  wall: number;
  roof: RoofKind;
  stone?: string;
  arched?: boolean;
  giantCols?: boolean;
  balconies?: boolean;
  rosettes?: boolean;
  portico?: { cols: number; pediment: 'tri' | 'semi' };
  door?: boolean;
}

const STONE = '#f1ece2';
const GRANITE = '#e6ddd1';
const SH = '#d9d0c1';
const DK = '#b3a896';
const WIN = '#3e4f69';
const WIN_L = '#8fb2d4';
const GLASS = '#6fa3d6';
const GLASS_D = '#4b7fb5';
const ROOF = '#f3f6fb';
const ROOF_SH = '#dbe5f0';
const PARAPET = '#d3cbbd';
const OUTLINE = '#8f97a6';
const IRON = '#2b2a33';
const LIGHTS = [C.red, C.gold, '#4fbf6b', '#5ab3e8'];

const SPECS: Record<string, Spec> = {
  A: { wall: 24, roof: 'garden', arched: true, door: true },
  G: { wall: 30, roof: 'solar', door: true },
  B: { wall: 32, roof: 'barrel', portico: { cols: 8, pediment: 'tri' }, door: true },
  H: { wall: 24, roof: 'plain', arched: true, door: true },
  C: { wall: 32, roof: 'plain', arched: true, door: true },
  D: { wall: 32, roof: 'plain', arched: true, door: true },
  E: { wall: 36, roof: 'plain', arched: true, giantCols: true, rosettes: true, door: true },
  F: { wall: 32, roof: 'plain', arched: true, rosettes: true, door: true },
  M: { wall: 32, roof: 'solar', arched: true, rosettes: true, stone: GRANITE, door: true },
  P: { wall: 28, roof: 'solar', arched: true, portico: { cols: 6, pediment: 'semi' }, door: true },
  U: { wall: 56, roof: 'plain', arched: true, balconies: true, door: true },
  T: { wall: 68, roof: 'plain', arched: true, balconies: true, door: true },
  SPORT: { wall: 26, roof: 'barrel', door: true },
  STAND: { wall: 12, roof: 'plain' },
  LINK: { wall: 28, roof: 'plain', arched: true },
};

const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const rand = (seed: number) => {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

/**
 * Builds (or rebuilds) the texture for one building and returns its key.
 * The facade (wall px tall) stands on the footprint's bottom edge; the roof fills the rest of
 * the footprint and the texture rises `wall / 2` px above it, so roofs read as foreshortened.
 */
export function buildingTexture(scene: Phaser.Scene, key: string, wTiles: number, hTiles: number, id: number): string {
  const w = wTiles * TILE;
  const d = hTiles * TILE;
  const texKey = `bld-${key}-${id}`;
  const wallOf = (k: string) => ({ I: 52, J: 38, QRS: 64 } as Record<string, number>)[k] ?? Math.round((SPECS[k] ?? SPECS.LINK).wall * 1.25);
  const wall = Math.min(wallOf(key), d + Math.round(wallOf(key) / 2) - 12);
  const rise = Math.round(wall / 2);
  const roofH = d + rise - wall;
  const height = d + rise;
  if (key === 'I') {
    const towerH = 136;
    const base = roofH - Math.round(roofH * 0.3); // tower base, from the top of the roof
    const extra = Math.max(0, towerH - base);
    makeCanvasTexture(scene, texKey, w, height + extra, (c) => drawI(c, w, roofH, wall, extra));
  } else if (key === 'J') {
    makeCanvasTexture(scene, texKey, w, height + 12, (c) => drawJ(c, w, roofH, wall, 12));
  } else if (key === 'QRS') {
    makeCanvasTexture(scene, texKey, w, height + 6, (c) => drawQRS(c, w, roofH, wall, 6));
  } else {
    const spec = { ...(SPECS[key] ?? SPECS.LINK), wall };
    const extra = key === 'T' || key === 'U' ? 20 : key === 'E' || key === 'P' ? 14 : 0;
    makeCanvasTexture(scene, texKey, w, height + extra, (c) => {
      c.translate(0, extra);
      drawStandard(c, key, spec, w, roofH, id);
    });
  }
  return texKey;
}

// ---- shared pieces -----------------------------------------------------------------------
function roof(c: Ctx, x: number, y: number, w: number, h: number, kind: RoofKind, seed: number, skylight = true) {
  const r = rand(seed);
  px(c, ROOF, x, y, w, h);
  for (let i = 0; i < (w * h) / 60; i++) px(c, ROOF_SH, x + r() * (w - 3), y + r() * (h - 1), 3, 1);
  if (kind === 'barrel') {
    for (let sx = x + 3; sx < x + w - 2; sx += 6) px(c, ROOF_SH, sx, y + 2, 1, h - 4);
    px(c, '#ffffff', x + 2, y + Math.floor(h * 0.35), w - 4, 2);
    px(c, ROOF_SH, x + 2, y + h - 5, w - 4, 3);
  } else if (kind === 'solar') {
    for (let py = y + 5; py < y + h - 10; py += 9) {
      for (let sx = x + 5; sx < x + w - 14; sx += 14) {
        px(c, '#33507a', sx, py, 12, 6);
        px(c, '#4d6f9e', sx, py + 2, 12, 1);
        px(c, '#4d6f9e', sx + 6, py, 1, 6);
        px(c, '#ffffff', sx, py, 12, 2); // snow sliding off the panels
      }
    }
  } else if (kind === 'garden') {
    // Babylon roof garden: snowy lawn, hedges and little trees
    px(c, '#e9f2ea', x + 4, y + 4, w - 8, h - 10);
    for (let i = 0; i < Math.max(3, (w * h) / 500); i++) {
      const tx = x + 6 + r() * (w - 16), ty = y + 6 + r() * (h - 20);
      px(c, '#2f6b4c', tx, ty + 2, 6, 4);
      px(c, '#ffffff', tx, ty + 1, 6, 2);
      px(c, C.trunk, tx + 2, ty + 6, 2, 2);
    }
    px(c, '#c9bfae', x + 4, y + Math.floor(h / 2), w - 8, 2);
  } else if (kind === 'glass') {
    const gx = x + w * 0.25, gw = w * 0.5, gy = y + h * 0.25, gh = h * 0.45;
    px(c, GLASS_D, gx, gy, gw, gh);
    for (let i = gx + 3; i < gx + gw - 1; i += 5) px(c, GLASS, i, gy + 1, 3, gh - 2);
    px(c, '#ffffff', gx, gy, gw, 2);
  } else {
    // rooftop units with snow caps
    for (let i = 0; i < Math.max(1, Math.floor((w * h) / 2500)); i++) {
      const ux = x + 6 + r() * (w - 18), uy = y + 6 + r() * (h - 18);
      px(c, '#a9b0ba', ux, uy + 2, 8, 5);
      px(c, '#ffffff', ux, uy, 8, 3);
    }
  }
  // long, deep roofs get a glazed skylight strip so they don't read as a blank slab
  if (skylight && h > 72 && w > 40 && kind !== 'barrel' && kind !== 'glass') {
    const sx = x + Math.floor(w * 0.3), sw = Math.max(8, Math.floor(w * 0.4));
    px(c, '#9fb3c8', sx, y + 10, sw, h - 26);
    for (let gy = y + 12; gy < y + h - 18; gy += 5) px(c, '#c7d6e6', sx + 1, gy, sw - 2, 2);
    px(c, '#ffffff', sx, y + 10, sw, 1);
  }
  // parapet round the roof; the front one is a balustrade. Dark outline keeps it off the snow.
  px(c, PARAPET, x, y, w, 2);
  px(c, PARAPET, x, y, 2, h);
  px(c, PARAPET, x + w - 2, y, 2, h);
  px(c, OUTLINE, x, y, w, 1);
  px(c, OUTLINE, x, y, 1, h);
  px(c, OUTLINE, x + w - 1, y, 1, h);
  px(c, PARAPET, x, y + h - 3, w, 3);
  for (let bx = x + 2; bx < x + w - 2; bx += 3) px(c, SH, bx, y + h - 2, 1, 2);
  px(c, '#ffffff', x, y + h - 4, w, 1);
}

function lights(c: Ctx, x: number, y: number, w: number) {
  for (let i = 1; i < w - 1; i += 3) px(c, LIGHTS[Math.floor(i / 3) % LIGHTS.length], x + i, y + ((i / 3) % 2));
}

function wreath(c: Ctx, cx: number, y: number) {
  px(c, '#2f8f4e', cx - 2, y, 5, 1);
  px(c, '#2f8f4e', cx - 3, y + 1, 1, 3);
  px(c, '#2f8f4e', cx + 3, y + 1, 1, 3);
  px(c, '#2f8f4e', cx - 2, y + 4, 5, 1);
  px(c, C.red, cx - 1, y + 4, 3, 2);
  px(c, C.gold, cx, y + 1);
}

interface FacadeOpts {
  stone?: string; arched?: boolean; giantCols?: boolean; balconies?: boolean; rosettes?: boolean; door?: boolean; glassTop?: boolean;
}
/** Neoclassical front wall: cornice, floors of windows, arched ground floor, plinth. */
function facade(c: Ctx, x: number, y: number, w: number, h: number, o: FacadeOpts) {
  const stone = o.stone ?? STONE;
  px(c, stone, x, y, w, h);
  px(c, SH, x + w - 3, y, 2, h); // side shading
  px(c, OUTLINE, x, y, 1, h);
  px(c, OUTLINE, x + w - 1, y, 1, h);
  px(c, DK, x, y, w, 2); // cornice
  px(c, SH, x, y + 2, w, 1);
  px(c, '#ffffff', x, y, w, 1);
  lights(c, x, y + 3, w);
  px(c, DK, x, y + h - 3, w, 3); // plinth
  px(c, SH, x, y + h - 3, w, 1);

  const groundH = o.arched ? 8 : 6;
  const top = y + 6;
  const upperBottom = y + h - 3 - groundH - 2;
  const floors = Math.max(0, Math.floor((upperBottom - top) / 7));
  const cols: number[] = [];
  for (let wx = x + 3; wx <= x + w - 6; wx += 6) cols.push(wx);

  if (o.glassTop && floors > 0) {
    px(c, GLASS_D, x + 1, top - 1, w - 3, 8);
    for (let gx = x + 2; gx < x + w - 3; gx += 4) px(c, GLASS, gx, top, 3, 6);
    px(c, '#c0392b', x, top + 7, w, 2);
  }
  for (let f = o.glassTop ? 1 : 0; f < floors; f++) {
    const wy = top + f * 7 + (o.glassTop ? 3 : 0);
    if (wy + 4 > upperBottom + 2) break;
    cols.forEach((wx, i) => {
      if (o.giantCols && i % 3 === 0) return;
      px(c, WIN, wx, wy, 3, 4);
      px(c, WIN_L, wx, wy, 1, 2);
      px(c, '#ffffff', wx, wy - 1, 3, 1); // snow on the lintel
      if (o.balconies) px(c, IRON, wx - 1, wy + 4, 5, 1);
      if (o.rosettes && f === floors - 1 && i % 2 === 1) px(c, DK, wx + 1, wy - 3, 1, 1);
    });
  }
  if (o.giantCols) {
    cols.forEach((wx, i) => {
      if (i % 3 !== 0) return;
      px(c, '#fbf8f2', wx, top - 1, 3, upperBottom - top + 3);
      px(c, SH, wx + 2, top - 1, 1, upperBottom - top + 3);
      px(c, DK, wx - 1, top - 2, 5, 1);
    });
  }
  // ground floor
  const gy = y + h - 3 - groundH;
  px(c, SH, x, gy - 2, w, 1);
  cols.forEach((wx) => {
    if (o.arched) {
      px(c, WIN, wx - 1, gy, 5, groundH - 1);
      px(c, stone, wx - 1, gy, 1, 1);
      px(c, stone, wx + 3, gy, 1, 1);
      px(c, WIN_L, wx + 1, gy + 1, 1, groundH - 2);
      px(c, '#ffffff', wx, gy - 1, 3, 1);
    } else {
      px(c, WIN, wx, gy + 1, 3, groundH - 2);
      px(c, WIN_L, wx, gy + 1, 1, 2);
    }
  });
  if (o.door) {
    const dx = x + Math.floor(w / 2) - 4;
    px(c, stone, dx - 2, gy - 3, 12, groundH + 3);
    px(c, '#4a3b33', dx, gy - 1, 8, groundH + 1);
    px(c, '#7ea3c9', dx + 1, gy, 6, groundH - 1);
    px(c, '#4a3b33', dx + 4, gy, 1, groundH - 1);
    px(c, stone, dx, gy - 1, 1, 1);
    px(c, stone, dx + 7, gy - 1, 1, 1);
    wreath(c, dx + 4, gy - 8);
  }
}

function portico(c: Ctx, cx: number, bottom: number, cols: number, height: number, pediment: 'tri' | 'semi', stone = STONE) {
  const span = cols * 6;
  const x0 = cx - Math.floor(span / 2);
  const top = bottom - height;
  // shadowed porch behind the columns
  px(c, '#c9bfae', x0, top + 4, span, height - 4);
  for (let i = 0; i < cols; i++) {
    const colX = x0 + 1 + i * 6;
    px(c, '#fbf8f2', colX, top + 4, 3, height - 5);
    px(c, SH, colX + 2, top + 4, 1, height - 5);
    px(c, DK, colX - 1, top + 3, 5, 1);
  }
  px(c, DK, x0 - 2, bottom - 1, span + 4, 1);
  px(c, stone, x0 - 2, top, span + 4, 4); // entablature
  px(c, DK, x0 - 2, top + 3, span + 4, 1);
  px(c, '#2f8f4e', x0, top + 1, span, 1); // garland
  for (let i = x0 + 2; i < x0 + span - 1; i += 6) px(c, C.red, i, top + 2, 2, 1);
  if (pediment === 'tri') {
    const half = Math.floor(span / 2) + 2;
    for (let r = 0; r < Math.min(10, half / 2); r++) {
      const ww = (half - r * 2) * 2;
      px(c, r === 0 ? DK : stone, cx - ww / 2, top - 1 - r, ww, 1);
      px(c, '#ffffff', cx - ww / 2, top - 2 - r, 2, 1);
      px(c, '#ffffff', cx + ww / 2 - 2, top - 2 - r, 2, 1);
    }
  } else {
    const rr = Math.min(12, Math.floor(span / 2) - 1);
    for (let yy = 0; yy < rr; yy++) {
      const half = Math.round(Math.sqrt(rr * rr - yy * yy));
      px(c, yy === rr - 1 ? '#ffffff' : stone, cx - half, top - 1 - yy, half * 2, 1);
    }
    px(c, C.gold, cx - 2, top - Math.floor(rr / 2) - 1, 4, 3);
  }
  wreath(c, cx, top - 6);
}

// ---- standard buildings -----------------------------------------------------------------
function drawStandard(c: Ctx, key: string, s: Spec, w: number, d: number, id: number) {
  roof(c, 0, 0, w, d, s.roof, id * 31 + key.length);
  const fy = d; // facade top
  facade(c, 0, fy, w, s.wall, {
    stone: s.stone, arched: s.arched, giantCols: s.giantCols, balconies: s.balconies, rosettes: s.rosettes,
    door: s.door && !s.portico,
  });
  if (s.portico) portico(c, Math.floor(w / 2), fy + s.wall - 2, s.portico.cols, Math.min(s.wall - 4, 24), s.portico.pediment, s.stone);

  if (key === 'E') {
    // taller corner pavilions with little rooftop pediments, like the E photo
    const pw = Math.max(16, Math.floor(w * 0.16));
    for (const x of [0, w - pw]) {
      px(c, STONE, x, fy - 6, pw, 8);
      px(c, DK, x, fy - 6, pw, 2);
      px(c, '#ffffff', x, fy - 7, pw, 1);
      px(c, STONE, x + pw / 2 - 4, fy - 12, 8, 6);
      px(c, '#ffffff', x + pw / 2 - 4, fy - 13, 8, 1);
      px(c, WIN, x + pw / 2 - 1, fy - 10, 2, 3);
      px(c, DK, x + 4, fy + 6, 1, s.wall - 12);
      px(c, DK, x + pw - 5, fy + 6, 1, s.wall - 12);
    }
    // the blue "E" sign by the corner
    px(c, '#1f4f9e', 4, fy + 6, 4, 5);
    px(c, '#ffffff', 5, fy + 7, 2, 1); px(c, '#ffffff', 5, fy + 9, 2, 1);
  }
  if (key === 'B') {
    // statues of the Greek gods along the auditorium front
    for (let i = 0; i < 6; i++) {
      const sx = 6 + i * Math.floor((w - 12) / 5);
      if (Math.abs(sx - w / 2) < 30) continue;
      px(c, DK, sx - 2, fy + s.wall - 7, 6, 4);
      px(c, '#ffffff', sx, fy + s.wall - 14, 2, 7);
      px(c, '#ffffff', sx - 1, fy + s.wall - 12, 4, 2);
      px(c, '#ffffff', sx, fy + s.wall - 16, 2, 2);
    }
  }
  if (key === 'SPORT') {
    // tall glass panels of the sports hall
    for (let gx = 6; gx < w - 10; gx += 10) {
      px(c, GLASS_D, gx, fy + 7, 7, s.wall - 12);
      px(c, GLASS, gx + 1, fy + 8, 2, s.wall - 14);
    }
  }
  if (key === 'P') {
    // row of arched openings along the parapet (from the P render)
    for (let ax = 6; ax < w - 8; ax += 10) {
      px(c, STONE, ax - 2, fy - 8, 9, 8);
      px(c, '#9aa6b5', ax, fy - 6, 5, 6);
      px(c, STONE, ax, fy - 6, 1, 1);
      px(c, STONE, ax + 4, fy - 6, 1, 1);
      px(c, '#ffffff', ax - 2, fy - 9, 9, 1);
    }
  }
  if (key === 'T') cupolas(c, w, fy, [8, Math.floor(w / 2), w - 9]);
  if (key === 'U') cupolas(c, w, fy, [Math.floor(w / 2)]);
  if (key === 'STAND') {
    for (let r = 0; r < d - 8; r += 4) px(c, r % 8 ? '#4fbf6b' : '#ffffff', 4, 4 + r, w - 8, 2);
    px(c, '#c9d3de', 0, 0, w, 3);
  }
}

function cupolas(c: Ctx, _w: number, fy: number, xs: number[]) {
  xs.forEach((cx) => {
    px(c, STONE, cx - 6, fy - 10, 12, 10);
    px(c, DK, cx - 6, fy - 10, 12, 1);
    px(c, WIN, cx - 2, fy - 8, 4, 5);
    px(c, STONE, cx - 2, fy - 8, 1, 1); px(c, STONE, cx + 1, fy - 8, 1, 1);
    for (let r = 0; r < 5; r++) px(c, r === 0 ? '#ffffff' : '#e9e3d6', cx - 5 + r, fy - 11 - r, 10 - r * 2, 1);
    px(c, C.gold, cx, fy - 19, 1, 3);
  });
}

// ---- I: the main building with the 108 m tower --------------------------------------------
function drawI(c: Ctx, w: number, d: number, wall: number, extra: number) {
  c.translate(0, extra);
  roof(c, 0, 0, w, d, 'plain', 7, false);
  facade(c, 0, d, w, wall, { arched: true, giantCols: true });
  portico(c, Math.floor(w / 2), d + wall - 2, 6, 26, 'tri');

  // Tower, front-centre of the roof, stepping in like a wedding cake
  const cx = Math.floor(w / 2);
  let y = d - Math.round(d * 0.32);
  const tiers: [number, number][] = [[68, 20], [54, 18], [42, 16], [32, 14], [24, 12]];
  tiers.forEach(([tw, th], t) => {
    const x = cx - tw / 2;
    // top surface of the tier below shows as a snowy ledge
    px(c, ROOF, x - 2, y - 3, tw + 4, 3);
    px(c, STONE, x, y - th, tw, th);
    px(c, SH, x + tw - 2, y - th, 2, th);
    px(c, DK, x, y - th, tw, 2);
    px(c, '#ffffff', x - 1, y - th - 1, tw + 2, 1);
    lights(c, x, y - th + 2, tw);
    // windows: centre ones arched on the upper tiers
    const n = Math.max(2, Math.floor((tw - 6) / 6));
    for (let i = 0; i < n; i++) {
      const wx = x + 4 + i * ((tw - 8) / n);
      px(c, WIN, wx, y - th + 6, 3, Math.min(6, th - 9));
      px(c, '#ffffff', wx, y - th + 5, 3, 1);
    }
    if (t === 3) { // the round window under the lantern
      px(c, WIN, cx - 2, y - th + 4, 4, 6);
      px(c, STONE, cx - 2, y - th + 4, 1, 1); px(c, STONE, cx + 1, y - th + 4, 1, 1);
    }
    y -= th;
  });
  // open lantern with columns, small dome, spire, golden sun
  px(c, ROOF, cx - 9, y - 2, 18, 2);
  px(c, STONE, cx - 8, y - 16, 16, 16);
  for (let i = 0; i < 3; i++) px(c, '#7f8fa6', cx - 6 + i * 5, y - 13, 3, 11);
  px(c, DK, cx - 8, y - 16, 16, 2);
  y -= 16;
  for (let r = 0; r < 6; r++) px(c, r === 0 ? '#ffffff' : '#ece6da', cx - 7 + r, y - r - 1, 14 - r * 2, 1);
  y -= 6;
  for (let r = 0; r < 26; r++) {
    const sw = r < 8 ? 4 : r < 18 ? 2 : 1;
    px(c, r % 6 === 0 ? C.gold : '#f4efe6', cx - Math.floor(sw / 2), y - r, sw, 1);
  }
  y -= 26;
  // sun: gold disc with rays
  px(c, C.gold, cx - 3, y - 7, 6, 6);
  px(c, '#fff6c8', cx - 1, y - 6, 2, 2);
  [[-5, -4], [4, -4], [-1, -10], [-1, 0], [-4, -8], [3, -8], [-4, -1], [3, -1]].forEach(([dx, dy]) => px(c, C.gold, cx + dx, y + dy, 2, 2));
  // banners by the entrance, like the I photo
  [-22, -16, 14, 20].forEach((dx, i) => {
    px(c, [C.gold, '#3b78c2', C.red, '#2aa198'][i], cx + dx, d + wall - 22, 3, 12);
  });
}

// ---- J: the dorm, JA and JB wings joined by the round JC hall ------------------------------
function drawJ(c: Ctx, w: number, d: number, wall: number, extra: number) {
  c.translate(0, extra);
  const wing = Math.round(w * 0.3);
  // snowy courtyard between the wings
  px(c, C.snow, wing, 0, w - wing * 2, d);
  for (const x of [0, w - wing]) {
    roof(c, x, 0, wing, d, 'plain', x + 3);
    facade(c, x, d, wing, wall, { arched: true, balconies: true });
  }
  const cw = w - wing * 2, cd = Math.round(d * 0.45);
  roof(c, wing, d - cd, cw, cd, 'plain', 5);
  facade(c, wing, d, cw, wall, { arched: true });
  portico(c, Math.floor(w / 2), d + wall - 2, 4, 20, 'tri');
  // JC rotunda: drum + snowy roof
  const rx = Math.floor(w / 2), ry = d - Math.round(cd * 0.55);
  const rw = Math.min(cw - 8, 44);
  px(c, STONE, rx - rw / 2, ry - 12, rw, 14);
  px(c, SH, rx + rw / 2 - 3, ry - 12, 3, 14);
  for (let i = rx - rw / 2 + 3; i < rx + rw / 2 - 4; i += 6) px(c, WIN, i, ry - 8, 3, 5);
  px(c, DK, rx - rw / 2, ry - 13, rw, 2);
  for (let r = 0; r < 6; r++) px(c, r === 0 ? DK : '#ffffff', rx - rw / 2 + 2 + r, ry - 19 + r, rw - 4 - r * 2, 1);
  lights(c, rx - rw / 2, ry - 11, rw);
  px(c, '#1f2633', rx - 8, d + wall - 13, 4, 3); // "JC" sign
  px(c, '#1f2633', rx + 5, d + wall - 13, 4, 3);
}

// ---- Q, R & S: research and innovation complex -------------------------------------------
const GLYPH: Record<string, string[]> = {
  Q: ['111', '101', '101', '111', '001'], R: ['110', '101', '110', '101', '101'], S: ['111', '100', '111', '001', '111'],
};
function letter(c: Ctx, ch: string, x: number, y: number, scale: number, color: string) {
  GLYPH[ch].forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') px(c, color, x + i * scale, y + j * scale, scale, scale); }));
}
function drawQRS(c: Ctx, w: number, d: number, wall: number, extra: number) {
  c.translate(0, extra);
  px(c, C.snow, 0, 0, w, d + wall); // courtyards
  const gap = TILE;
  const bw = Math.floor((w - gap * 2) / 3);
  ['Q', 'R', 'S'].forEach((ch, i) => {
    const x = i * (bw + gap);
    const depth = i === 1 ? d : d - TILE * 2;
    const top = d - depth;
    roof(c, x, top, bw, depth, i === 1 ? 'glass' : 'solar', 17 + i);
    facade(c, x, d, bw, wall, { arched: true, glassTop: true, door: true });
    letter(c, ch, x + 6, d + 12, 3, '#c0392b');
  });
  // glass sky bridges between the blocks
  for (let i = 0; i < 2; i++) {
    const bx = (i + 1) * bw + i * gap;
    px(c, GLASS_D, bx, d + 10, gap, 8);
    px(c, GLASS, bx + 1, d + 11, gap - 2, 3);
    px(c, '#ffffff', bx, d + 9, gap, 1);
  }
}
