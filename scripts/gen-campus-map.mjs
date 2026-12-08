// Generates public/assets/maps/campus.json (Tiled JSON) from the real VinUni layout.
//
// Source: scripts/data/vinuni-osm.json, an OpenStreetMap extract of the campus
// (c) OpenStreetMap contributors, ODbL. Roads, footpaths, lakes, the stadium and the
// existing buildings come straight from it. M, P, U, T and Q/R/S are not on OSM yet,
// so they are placed by hand from VinUni's expansion render (see NEW_BUILDINGS).
//
// The campus is rotated 32 degrees so the main gate is at the bottom and the
// gate -> fountain -> plaza -> I tower axis runs straight up, like the aerial photo.
// One tile (16 px) is about 5 m.
//
// Tile layers: ground (visual), decor (trees), blocked (collision only, hidden).
// Object layer: spawn, buildings, portals, info signs and landmarks.
import { readFileSync, writeFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync(new URL('./data/vinuni-osm.json', import.meta.url), 'utf8'));
const T = 16;
const MPT = 5; // metres per tile
const ANGLE = (32 * Math.PI) / 180;
const LAT0 = 20.989, LON0 = 105.946;
const MARGIN = 4, EXTRA_BOTTOM = 8;

// ---- tileset layout (must match src/gfx/campusTiles.ts) --------------------------
// index = row * 16 + col; gid = index + 1
export const TILE = {
  LAWN: 0, LAWN_TUFT: 1, LAWN_SPARKLE: 2, LAWN_SHADE: 3,
  FOREST: 4, FOREST2: 5, PITCH: 6, TRACK: 7, HEDGE: 8, BLOCK: 9,
  PINE: 10, ROUND_TREE: 11, CYPRESS: 12, SHRUB: 13, LAMP: 14, BENCH: 15,
  PATH: 16, ROAD: 32, PLAZA: 48, ICE: 64, TRACK_RING: 80, // + 4-bit edge mask (1 up, 2 right, 4 down, 8 left)
  FENCE: 96, // + 4-bit mask of neighbouring fence tiles (1 up, 2 right, 4 down, 8 left)
};
const gid = (i) => i + 1;

// ---- projection ------------------------------------------------------------------
const proj = ([lat, lon]) => {
  const x = (lon - LON0) * 111320 * Math.cos((LAT0 * Math.PI) / 180);
  const y = -(lat - LAT0) * 110574;
  return [x * Math.cos(ANGLE) + y * Math.sin(ANGLE), -x * Math.sin(ANGLE) + y * Math.cos(ANGLE)];
};
const campus = DATA.ways.find((w) => w.tags.amenity === 'university');
const cpts = campus.geom.map(proj);
const minX = Math.min(...cpts.map((p) => p[0])), maxX = Math.max(...cpts.map((p) => p[0]));
const minY = Math.min(...cpts.map((p) => p[1])), maxY = Math.max(...cpts.map((p) => p[1]));
const W = Math.ceil((maxX - minX) / MPT) + MARGIN * 2;
const H = Math.ceil((maxY - minY) / MPT) + MARGIN * 2 + EXTRA_BOTTOM;
const toTile = (ll) => { const [x, y] = proj(ll); return [(x - minX) / MPT + MARGIN, (y - minY) / MPT + MARGIN]; };
const campusPoly = campus.geom.map(toTile);

// ---- grids -------------------------------------------------------------------------
const S = { LAWN: 0, PATH: 1, ROAD: 2, PLAZA: 3, WATER: 4, FOREST: 5, PITCH: 6, TRACK: 7 };
const WALKABLE = new Set([S.PATH, S.ROAD, S.PLAZA]);
const surf = new Uint8Array(W * H).fill(S.LAWN);
const bld = new Int16Array(W * H).fill(-1); // building index or -1
const deco = new Array(W * H).fill(0);
const idx = (x, y) => y * W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const setS = (x, y, v) => { if (inMap(x, y)) surf[idx(x, y)] = v; };
const getS = (x, y) => (inMap(x, y) ? surf[idx(x, y)] : S.FOREST);

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function fillPoly(poly, fn) {
  const ys = poly.map((p) => p[1]), xs = poly.map((p) => p[0]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++)
      if (inMap(x, y) && pointInPoly(x + 0.5, y + 0.5, poly)) fn(x, y);
}
function strokeLine(pts, radius, fn) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(len / 0.2));
    for (let s = 0; s <= steps; s++) {
      const cx = x0 + ((x1 - x0) * s) / steps, cy = y0 + ((y1 - y0) * s) / steps;
      const r = Math.ceil(radius);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const tx = Math.floor(cx) + dx, ty = Math.floor(cy) + dy;
        if (Math.hypot(tx + 0.5 - cx, ty + 0.5 - cy) <= radius) fn(tx, ty);
      }
    }
  }
}
const fillRect = (x, y, w, h, fn) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inMap(i, j)) fn(i, j); };

// ---- 1. water, stadium, plazas ----------------------------------------------------
for (const w of DATA.ways) {
  const t = w.tags;
  if (t.natural === 'water') fillPoly(w.geom.map(toTile), (x, y) => setS(x, y, S.WATER));
}
fillPoly(DATA.ways.find((w) => w.tags.leisure === 'stadium').geom.map(toTile), (x, y) => setS(x, y, S.TRACK));
for (const w of DATA.ways) if (w.tags.leisure === 'pitch') fillPoly(w.geom.map(toTile), (x, y) => setS(x, y, S.PITCH));
for (const w of DATA.ways) {
  const t = w.tags;
  if (t.amenity === 'parking' || (t.highway && t.area === 'yes')) fillPoly(w.geom.map(toTile), (x, y) => setS(x, y, S.ROAD));
}

// ---- 2. roads and footpaths ---------------------------------------------------------
const ROAD_R = { secondary: 2.2, secondary_link: 1.5, tertiary: 1.8, tertiary_link: 1.3, residential: 1.4, service: 1.1, pedestrian: 1.1, unclassified: 1.3 };
for (const w of DATA.ways) {
  const h = w.tags.highway;
  if (!h || w.tags.area === 'yes') continue;
  const pts = w.geom.map(toTile);
  if (h === 'footway' || h === 'path' || h === 'steps' || h === 'cycleway') {
    strokeLine(pts, 0.75, (x, y) => { if (getS(x, y) !== S.ROAD) setS(x, y, getS(x, y) === S.WATER ? S.PATH : S.PATH); });
  } else if (ROAD_R[h]) {
    strokeLine(pts, ROAD_R[h], (x, y) => setS(x, y, S.ROAD));
  }
}

// ---- 3. main axis: paved plaza in front of I, central walk to the fountain ---------
const fountainWay = DATA.ways.find((w) => w.tags.amenity === 'fountain');
const fpoly = fountainWay.geom.map(toTile);
const fountain = {
  x: (Math.min(...fpoly.map((p) => p[0])) + Math.max(...fpoly.map((p) => p[0]))) / 2,
  y: (Math.min(...fpoly.map((p) => p[1])) + Math.max(...fpoly.map((p) => p[1]))) / 2,
};
const AXIS = Math.round(fountain.x); // tile column of the centre line
// Plaza (about 40 x 45 m) right below I's front steps
fillRect(AXIS - 6, 67, 12, 9, (x, y) => setS(x, y, S.PLAZA));
// Grand walk from the plaza down past the lawn to the fountain and the gate
fillRect(AXIS - 1, 76, 3, Math.round(fountain.y) - 76, (x, y) => setS(x, y, S.PLAZA));

// ---- 4. outside the campus: forest, except the lake, river and the gate forecourt ---
const GATE = { x: AXIS, y: 0 };
// The gate sits where the centre line meets the campus boundary at the bottom
for (let y = H - 1; y > 0; y--) if (pointInPoly(AXIS + 0.5, y + 0.5, campusPoly)) { GATE.y = y; break; }
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (pointInPoly(x + 0.5, y + 0.5, campusPoly)) continue;
  const s = getS(x, y);
  if (s === S.WATER) continue;
  const nearGate = Math.abs(x + 0.5 - GATE.x) < 9 && y >= GATE.y - 1 && y <= GATE.y + 6;
  if (nearGate && WALKABLE.has(s)) continue;
  setS(x, y, S.FOREST);
}
// Forecourt road outside the gate
fillRect(AXIS - 7, GATE.y + 2, 15, 3, (x, y) => { if (getS(x, y) !== S.WATER) setS(x, y, S.ROAD); });
fillRect(AXIS - 1, GATE.y - 2, 3, 4, (x, y) => setS(x, y, S.PLAZA));

// ---- 5. buildings -----------------------------------------------------------------
// key, OSM id (or null + rect for new ones), display name, info line, wall height in px
const OSM_BUILDINGS = [
  ['I', 896414898, 'I Building', 'Admin, admissions and the 108 m tower with the golden sun'],
  ['A', 896414899, 'A Building', 'Library, open 24/7, with the Babylon roof garden'],
  ['G', 896414900, 'G Building', 'Labs and research centres'],
  ['B', 896414930, 'B Building', 'Auditorium, 1,500 seats'],
  ['H', 896414929, 'H Building', 'Classrooms'],
  ['C', 896414902, 'C Building', 'Classrooms and lecture halls'],
  ['D', 896414901, 'D Building', 'Classrooms'],
  ['E', 896414907, 'E Building', 'Classrooms and the canteen'],
  ['F', 896414922, 'F Building', 'Classrooms'],
  ['SPORT', 881048981, 'K Building', 'Sports complex: Olympic pool, gym and sports hall'],
  ['J', 1082884766, 'J Building', 'Student dorm: JA, JB and the JC hall'],
  ['STAND', 854837615, 'Stadium stand', 'Grandstand of the VinUni Stadium'],
  ['LINK', 896414912, '', ''], ['LINK', 896414913, '', ''], ['LINK', 896414914, '', ''],
  ['LINK', 896414919, '', ''], ['LINK', 896414920, '', ''],
  ['LINK', 896414926, '', ''], ['LINK', 896414927, '', ''], ['LINK', 896414928, '', ''],
];
// Not on OpenStreetMap yet: placed from VinUni's campus expansion render. [x, y, w, h] in tiles.
const NEW_BUILDINGS = [
  ['QRS', [8, 7, 27, 24], 'Q, R & S Buildings', 'Research and Innovation'],
  ['P', [64, 38, 13, 10], 'P Building', 'Conference centre and canteen'],
  ['M', [64, 58, 12, 11], 'M Building', 'Admission hall and classrooms'],
  ['U', [82, 52, 9, 12], 'U Building', 'Guest accommodation and serviced residence'],
  ['T', [87, 33, 17, 8], 'T Building', 'New dormitory'],
];

const buildings = [];
for (const [key, id, name, info] of OSM_BUILDINGS) {
  const w = DATA.ways.find((v) => v.id === id);
  const p = w.geom.map(toTile);
  const x0 = Math.round(Math.min(...p.map((q) => q[0]))), x1 = Math.round(Math.max(...p.map((q) => q[0])));
  const y0 = Math.round(Math.min(...p.map((q) => q[1]))), y1 = Math.round(Math.max(...p.map((q) => q[1])));
  buildings.push({ key, name, info, x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) });
}
for (const [key, [x, y, w, h], name, info] of NEW_BUILDINGS) buildings.push({ key, name, info, x, y, w, h });

// I's front steps reach the plaza
const I = buildings.find((b) => b.key === 'I');
buildings.forEach((b, i) => fillRect(b.x, b.y, b.w, b.h, (x, y) => { bld[idx(x, y)] = i; }));
// Keep a 1-tile walkable apron round new buildings' fronts so the paths they cut stay connected
for (const b of buildings.filter((b) => NEW_BUILDINGS.some((n) => n[0] === b.key))) {
  fillRect(b.x - 1, b.y + b.h, b.w + 2, 1, (x, y) => { if (bld[idx(x, y)] < 0 && getS(x, y) !== S.WATER) setS(x, y, S.PATH); });
}

// ---- 6. doors: carve a path from every door to the nearest walkable tile ------------
// market: Christmas stage + booth tiles (set in step 6b), they block like buildings once placed
const market = new Uint8Array(W * H);
const isFree = (x, y) => inMap(x, y) && bld[idx(x, y)] < 0 && !market[idx(x, y)];
const isWalk = (x, y) => isFree(x, y) && WALKABLE.has(getS(x, y));
function carveFrom(sx, sy) {
  // BFS over non-building, non-water, inside-map tiles to the closest walkable one
  const prev = new Map(); const q = [[sx, sy]]; prev.set(idx(sx, sy), -1);
  while (q.length) {
    const [x, y] = q.shift();
    if (isWalk(x, y)) {
      let k = idx(x, y);
      while (k !== -1) { const cx = k % W, cy = Math.floor(k / W); if (!WALKABLE.has(surf[k])) surf[k] = S.PATH; k = prev.get(k); void cx; void cy; }
      return true;
    }
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!isFree(nx, ny) || prev.has(idx(nx, ny))) continue;
      const s = getS(nx, ny);
      if (s === S.WATER || s === S.FOREST || s === S.TRACK || s === S.PITCH) continue;
      prev.set(idx(nx, ny), idx(x, y)); q.push([nx, ny]);
    }
  }
  return false;
}
for (const b of buildings) {
  if (b.key === 'LINK' || b.key === 'STAND') continue;
  // Prefer the front (bottom) centre, then the sides, then the back
  const cands = [
    [b.x + Math.floor(b.w / 2), b.y + b.h, 'down'],
    [b.x - 1, b.y + Math.floor(b.h / 2), 'left'],
    [b.x + b.w, b.y + Math.floor(b.h / 2), 'right'],
    [b.x + Math.floor(b.w / 2), b.y - 1, 'up'],
  ];
  for (const [dx, dy, side] of cands) {
    if (!isFree(dx, dy) || getS(dx, dy) === S.WATER || getS(dx, dy) === S.FOREST) continue;
    if (carveFrom(dx, dy)) { if (!WALKABLE.has(getS(dx, dy))) setS(dx, dy, S.PATH); b.door = { x: dx, y: dy, side }; break; }
  }
}

// Stadium entrance: path from the stadium's front edge down to the road
const stadium = DATA.ways.find((w) => w.tags.leisure === 'stadium');
const stadiumTiles = stadium.geom.map(toTile);
const stX = Math.round((Math.min(...stadiumTiles.map((p) => p[0])) + Math.max(...stadiumTiles.map((p) => p[0]))) / 2);
let stY = Math.round(Math.max(...stadiumTiles.map((p) => p[1])));
const stTop = stY; // first tile of the entrance path, right at the stadium's front edge
while (stY < H && !(WALKABLE.has(getS(stX, stY)) && isFree(stX, stY))) { setS(stX, stY, S.PATH); stY++; }

// Connectivity: every walkable patch must join the network that starts at the gate.
// Big patches (or ones holding a door) get a path carved to it; tiny leftovers become lawn.
{
  const start = idx(AXIS, GATE.y - 3);
  const walkI = (k) => WALKABLE.has(surf[k]) && bld[k] < 0;
  const label = new Int32Array(W * H).fill(-1);
  const comps = [];
  for (let k = 0; k < W * H; k++) {
    if (!walkI(k) || label[k] >= 0) continue;
    const id = comps.length, tiles = [k]; label[k] = id;
    for (let n = 0; n < tiles.length; n++) {
      const x = tiles[n] % W, y = Math.floor(tiles[n] / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!inMap(nx, ny)) continue;
        const kk = idx(nx, ny);
        if (walkI(kk) && label[kk] < 0) { label[kk] = id; tiles.push(kk); }
      }
    }
    comps.push(tiles);
  }
  const main = label[start];
  const doorTiles = new Set(buildings.filter((b) => b.door).map((b) => idx(b.door.x, b.door.y)));
  doorTiles.add(idx(stX, stY - 1));
  comps.forEach((tiles, id) => {
    if (id === main) return;
    if (tiles.length < 6 && !tiles.some((k) => doorTiles.has(k))) { tiles.forEach((k) => { surf[k] = S.LAWN; }); return; }
    // BFS from the whole patch across lawn to the main network, then carve the route
    const prev = new Map(); const q = [...tiles]; tiles.forEach((k) => prev.set(k, -1));
    for (let n = 0; n < q.length; n++) {
      const k = q[n];
      if (label[k] === main) { let c = prev.get(k); while (c !== -1 && c !== undefined) { if (!WALKABLE.has(surf[c])) surf[c] = S.PATH; c = prev.get(c); } return; }
      const x = k % W, y = Math.floor(k / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!inMap(nx, ny)) continue;
        const kk = idx(nx, ny);
        if (prev.has(kk) || bld[kk] >= 0) continue;
        const sv = surf[kk];
        if (sv === S.WATER || sv === S.FOREST || sv === S.TRACK || sv === S.PITCH) continue;
        prev.set(kk, k); q.push(kk);
      }
    }
  });
}

// ---- 6b. Christmas market: red stage just north of the fountain, booths over the front lawns ----
// Long stands on the stage (his Hype Night game). The stage sits across the grand walk, so people go
// round it on the two side paths; the booths only take lawn tiles, so every path stays open.
const STAGE = { x: AXIS - 4, y: Math.round(fountain.y) - 12, w: 9, h: 5 };
fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h, (x, y) => { market[idx(x, y)] = 1; });
const BOOTH_W = 3, BOOTH_H = 2, BOOTH_KINDS = 10;
const booths = [];
{
  const FRONT = { x0: 8, x1: 68, y0: 60, y1: 106 };
  const clearOfLandmarks = (x, y) =>
    !(x >= STAGE.x - 2 && x < STAGE.x + STAGE.w + 2 && y >= STAGE.y - 2 && y < STAGE.y + STAGE.h + 3) && // stage + crowd space
    !(Math.abs(x + 0.5 - fountain.x) < 13 && y > fountain.y - 6) && // fountain, colonnades, gate
    !(Math.abs(x - AXIS) < 9 && y < 77); // plaza and the giant tree
  // keep the ground in front of every building door free (NPCs stand there, e.g. Bach at the F door)
  const doorSpots = buildings.filter((b) => b.door).map((b) => b.door);
  const clearOfDoors = (x, y) => !doorSpots.some((d) => Math.abs(x - d.x) <= 3 && y - d.y >= -1 && y - d.y <= 3);
  const okTile = (x, y) => inMap(x, y) && getS(x, y) === S.LAWN && bld[idx(x, y)] < 0 && !market[idx(x, y)]
    && pointInPoly(x + 0.5, y + 0.5, campusPoly) && clearOfLandmarks(x, y) && clearOfDoors(x, y);
  let k = 0;
  for (let y = FRONT.y0; y < FRONT.y1; y++) for (let x = FRONT.x0; x < FRONT.x1; x++) {
    let ok = true;
    for (let j = 0; j < BOOTH_H && ok; j++) for (let i = 0; i < BOOTH_W && ok; i++) if (!okTile(x + i, y + j)) ok = false;
    if (!ok) continue;
    // the counter faces a path (at least 2 walkable tiles right in front)
    let front = 0;
    for (let i = 0; i < BOOTH_W; i++) if (WALKABLE.has(getS(x + i, y + BOOTH_H)) && bld[idx(x + i, y + BOOTH_H)] < 0) front++;
    if (front < 2) continue;
    // booths may stand shoulder to shoulder in a row, but keep a tile clear above them and off building walls
    let crowded = false;
    for (let j = -1; j <= BOOTH_H && !crowded; j++) for (let i = -1; i <= BOOTH_W; i++) {
      if (!inMap(x + i, y + j)) continue;
      const k2 = idx(x + i, y + j);
      if (bld[k2] >= 0 || (market[k2] && (j < 0 || j >= BOOTH_H || market[k2] === 1))) { crowded = true; break; }
    }
    if (crowded) continue;
    fillRect(x, y, BOOTH_W, BOOTH_H, (a, b) => { market[idx(a, b)] = 2; });
    booths.push({ x, y, kind: k++ % BOOTH_KINDS });
  }
}

// ---- 7. trees and shrubs on the lawns -----------------------------------------------
let seed = 20261201; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const nearBuilding = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (inMap(x + i, y + j) && bld[idx(x + i, y + j)] >= 0) return true; return false; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (getS(x, y) !== S.LAWN || bld[idx(x, y)] >= 0 || market[idx(x, y)] || nearBuilding(x, y, 1)) continue;
  // stay clear of the fountain, gate and colonnades
  if (Math.abs(x - AXIS) < 9 && y > fountain.y - 6) continue;
  const nextToPath = [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => WALKABLE.has(getS(x + dx, y + dy)));
  const r = rnd();
  if (r < (nextToPath ? 0.16 : 0.07)) deco[idx(x, y)] = gid(rnd() < 0.55 ? TILE.ROUND_TREE : TILE.PINE);
  else if (r < (nextToPath ? 0.2 : 0.09)) deco[idx(x, y)] = gid(TILE.SHRUB);
}
// Cypress rows along the grand walk (they line the real plaza)
for (let y = 76; y < Math.round(fountain.y) - 5; y += 2) {
  for (const x of [AXIS - 2, AXIS + 2]) if (getS(x, y) === S.LAWN && !market[idx(x, y)] && y < STAGE.y - 1 && !nearBuilding(x, y, 0)) deco[idx(x, y)] = gid(TILE.CYPRESS);
}
// Lamp posts along the plaza edge
for (let x = AXIS - 6; x <= AXIS + 6; x += 4) for (const y of [66]) if (getS(x, y) === S.LAWN && bld[idx(x, y)] < 0) deco[idx(x, y)] = gid(TILE.LAMP);

// ---- 7b. fence along the campus border ----------------------------------------------
// Every tile just inside the campus outline gets a fence, except the gate opening.
// Using 8-neighbours keeps the fence 4-connected, so nothing slips through diagonally.
const fence = new Uint8Array(W * H);
const insideCampus = (x, y) => pointInPoly(x + 0.5, y + 0.5, campusPoly);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!insideCampus(x, y) || bld[idx(x, y)] >= 0 || getS(x, y) === S.WATER) continue;
  let edge = false;
  for (let j = -1; j <= 1 && !edge; j++) for (let i = -1; i <= 1; i++) if ((i || j) && !insideCampus(x + i, y + j)) { edge = true; break; }
  if (!edge) continue;
  if (x >= AXIS - 4 && x <= AXIS + 4 && Math.abs(y - GATE.y) <= 3) continue; // the gate itself
  fence[idx(x, y)] = 1;
}
const isFence = (x, y) => inMap(x, y) && fence[idx(x, y)] === 1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!isFence(x, y)) continue;
  const m = (isFence(x, y - 1) ? 1 : 0) | (isFence(x + 1, y) ? 2 : 0) | (isFence(x, y + 1) ? 4 : 0) | (isFence(x - 1, y) ? 8 : 0);
  deco[idx(x, y)] = gid(TILE.FENCE + m);
}

const walkUnder = (g) => g === gid(TILE.ROUND_TREE) || g === gid(TILE.PINE);

// ---- 8. tile layers -----------------------------------------------------------------
const ground = new Array(W * H).fill(0);
const blocked = new Array(W * H).fill(0);
const walk = (x, y) => WALKABLE.has(getS(x, y)) && (!inMap(x, y) || bld[idx(x, y)] < 0);
const water = (x, y) => getS(x, y) === S.WATER;
const mask = (x, y, same) => (same(x, y - 1) ? 0 : 1) | (same(x + 1, y) ? 0 : 2) | (same(x, y + 1) ? 0 : 4) | (same(x - 1, y) ? 0 : 8);
seed = 42;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = idx(x, y), s = surf[i];
  let t;
  if (s === S.PATH) t = TILE.PATH + mask(x, y, walk);
  else if (s === S.ROAD) t = TILE.ROAD + mask(x, y, walk);
  else if (s === S.PLAZA) t = TILE.PLAZA + mask(x, y, walk);
  else if (s === S.WATER) t = TILE.ICE + mask(x, y, water);
  else if (s === S.FOREST) t = rnd() < 0.5 ? TILE.FOREST : TILE.FOREST2;
  else if (s === S.PITCH) t = TILE.PITCH;
  else if (s === S.TRACK) t = TILE.TRACK_RING + mask(x, y, (a, b) => getS(a, b) === S.TRACK || getS(a, b) === S.PITCH);
  else { const r = rnd(); t = r < 0.08 ? TILE.LAWN_TUFT : r < 0.13 ? TILE.LAWN_SPARKLE : r < 0.2 ? TILE.LAWN_SHADE : TILE.LAWN; }
  ground[i] = gid(t);
  // Snowy lawn is walkable now; trees, shrubs, lamps and the fence on it still block
  // ...except the broadleaf and pine trees: their canopies stand high enough to walk under
  // The stadium (running track + football pitch) is walkable too: you can cross the pitch
  if ((!WALKABLE.has(s) && s !== S.LAWN && s !== S.PITCH && s !== S.TRACK) || bld[i] >= 0 || (deco[i] && !walkUnder(deco[i])) || market[i]) blocked[i] = gid(TILE.BLOCK);
}

// ---- 9. objects -----------------------------------------------------------------------
let oid = 1;
const objects = [];
const point = (name, type, x, y, props) => objects.push({ id: oid++, name, type, x: x * T, y: y * T, width: 0, height: 0, point: true, rotation: 0, visible: true, ...(props ? { properties: props } : {}) });
const rect = (name, type, x, y, w, h, props) => objects.push({ id: oid++, name, type, x: x * T, y: y * T, width: w * T, height: h * T, rotation: 0, visible: true, ...(props ? { properties: props } : {}) });
const str = (name, value) => ({ name, type: 'string', value });
const bool = (name, value) => ({ name, type: 'bool', value });

point('spawn', 'spawn', AXIS + 0.5, GATE.y - 3);
point('gate', 'landmark', AXIS + 0.5, GATE.y + 1);
point('fountain', 'landmark', fountain.x, fountain.y);
point('giant-tree', 'landmark', AXIS + 0.5, 74);
point('colonnade-left', 'landmark', AXIS - 7.5, fountain.y + 3);
point('colonnade-right', 'landmark', AXIS + 8.5, fountain.y + 3);

rect('xmas-stage', 'stage', STAGE.x, STAGE.y, STAGE.w, STAGE.h);
booths.forEach((b, i) => rect(`booth-${i}`, 'booth', b.x, b.y, BOOTH_W, BOOTH_H, [{ name: 'kind', type: 'int', value: b.kind }]));
// Long stands at the front of the stage, mic in hand. `lift` raises the sprite onto the stage floor.
point('long', 'npc', AXIS + 0.5, STAGE.y + STAGE.h, [str('scene', 'HypeNight'), str('title', 'Long'), str('npc', 'long'), { name: 'lift', type: 'int', value: 12 }]);

for (const b of buildings) {
  rect(b.key === 'LINK' ? 'link' : b.key, 'building', b.x, b.y, b.w, b.h, [str('key', b.key), str('title', b.name), str('info', b.info)]);
}

// Minigame doors and info signs
// (Present Stacking at A was dropped 2026-12-01: Chinh's bird photo game took the library slot)
const MINIGAMES = {};
for (const b of buildings) {
  if (!b.door) continue;
  const { x, y } = b.door;
  const game = MINIGAMES[b.key];
  const props = game
    ? [str('scene', game[0]), str('title', `${game[1]} (${b.name})`), bool('ready', game[2]), str('info', b.info)]
    : [str('title', b.name), str('info', b.info)];
  rect(b.key, game ? 'portal' : 'info', x - 0.5, y - 0.25, 2, 1.25, props);
}
// NPCs. Jimmy stands just beside the K Building (sports complex) door and runs the bench press.
const K = buildings.find((b) => b.key === 'SPORT');
if (K?.door) {
  const { x: dx, y: dy } = K.door;
  const spot = [[dx + 2, dy], [dx - 2, dy], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 1, dy + 1], [dx, dy + 2]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)]);
  if (spot) {
    const [x, y] = spot;
    point('jimmy', 'npc', x + 0.5, y + 1, [str('scene', 'BenchPress'), str('title', 'Jimmy'), str('npc', 'jimmy')]);
  } else console.warn('no free tile next to the K Building door for Jimmy');
}

// Chinh stands just beside the A Building (library) door and runs the bird photo game.
const A = buildings.find((b) => b.key === 'A');
if (A?.door) {
  const { x: dx, y: dy } = A.door;
  const spot = [[dx + 2, dy], [dx - 2, dy], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 1, dy + 1], [dx, dy + 2]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)]);
  if (spot) {
    const [x, y] = spot;
    point('chinh', 'npc', x + 0.5, y + 1, [str('scene', 'BirdPhoto'), str('title', 'Chinh'), str('npc', 'chinh')]);
  } else console.warn('no free tile next to the A Building door for Chinh');
}

// Chi Anh stands just beside the T Building (new dormitory) door and runs the gift drop rope puzzle.
const Tb = buildings.find((b) => b.key === 'T');
if (Tb?.door) {
  const { x: dx, y: dy } = Tb.door;
  const spot = [[dx + 2, dy], [dx - 2, dy], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 1, dy + 1], [dx, dy + 2]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)]);
  if (spot) {
    const [x, y] = spot;
    point('chianh', 'npc', x + 0.5, y + 1, [str('scene', 'GiftDrop'), str('title', 'Chi Anh'), str('npc', 'chianh')]);
  } else console.warn('no free tile next to the T Building door for Chi Anh');
}

// The second Duy, "Duy (D)", stands just beside the D Building door and runs Doodle Noel.
const Db = buildings.find((b) => b.key === 'D');
if (Db?.door) {
  const { x: dx, y: dy } = Db.door;
  const spot = [[dx + 2, dy], [dx - 2, dy], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 1, dy + 1], [dx, dy + 2]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)]);
  if (spot) {
    const [x, y] = spot;
    point('duyd', 'npc', x + 0.5, y + 1, [str('scene', 'DoodleNoel'), str('title', 'Duy (D)'), str('npc', 'duyd')]);
  } else console.warn('no free tile next to the D Building door for Duy (D)');
}

// Bach stands just beside the F Building door and runs Block Exam.
const Fb = buildings.find((b) => b.key === 'F');
if (Fb?.door) {
  const { x: dx, y: dy } = Fb.door;
  // the market booths crowd this lawn: keep a tile of space round him so no awning hides him
  const clearOfBooths = (x, y) => { for (let j = -1; j <= 2; j++) for (let i = -1; i <= 1; i++) if (inMap(x + i, y + j) && market[idx(x + i, y + j)]) return false; return true; };
  const spot = [[dx + 2, dy], [dx - 2, dy], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 1, dy + 1], [dx - 1, dy + 1], [dx, dy + 2], [dx + 3, dy + 1], [dx - 3, dy + 1]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)] && clearOfBooths(x, y));
  console.log(`F door at ${dx},${dy}; Bach at ${spot}`);
  if (spot) {
    const [x, y] = spot;
    point('bach', 'npc', x + 0.5, y + 1, [str('scene', 'BlockExam'), str('title', 'Bach'), str('npc', 'bach')]);
  } else console.warn('no free tile next to the F Building door for Bach');
}

// Nam stands just beside the I Building (tower) main door, on the plaza, and runs Aura Farm.
const Ib = buildings.find((b) => b.key === 'I');
if (Ib?.door) {
  const { x: dx, y: dy } = Ib.door;
  const spot = [[dx + 2, dy], [dx - 2, dy], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 1, dy + 1], [dx, dy + 2]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)]);
  if (spot) {
    const [x, y] = spot;
    point('nam', 'npc', x + 0.5, y + 1, [str('scene', 'AuraFarm'), str('title', 'Nam'), str('npc', 'nam')]);
  } else console.warn('no free tile next to the I Building door for Nam');
}

// Khoi stands in front of the P Building (conference centre + canteen), just beside its door, and runs Feast Fall.
// His little food table sits on the tile to his right (blocked).
const Pb = buildings.find((b) => b.key === 'P');
if (Pb?.door) {
  const { x: dx, y: dy } = Pb.door;
  // on the lawn just below the front apron, so neither he nor the table cuts the path along the building
  const ok = (x, y) => isFree(x, y) && getS(x, y) === S.LAWN && !deco[idx(x, y)] && !isFence(x, y);
  const spot = [[dx + 2, dy + 1], [dx - 3, dy + 1], [dx + 3, dy + 1], [dx - 4, dy + 1], [dx + 2, dy + 2], [dx - 3, dy + 2]]
    .find(([x, y]) => ok(x, y) && isFree(x + 1, y) && getS(x + 1, y) === S.LAWN && !isFence(x + 1, y));
  console.log(`P door at ${dx},${dy}; Khoi at ${spot}`);
  if (spot) {
    const [x, y] = spot;
    deco[idx(x + 1, y)] = 0; // a shrub may grow there: the table replaces it
    blocked[idx(x + 1, y)] = gid(TILE.BLOCK);
    point('khoi', 'npc', x + 0.5, y + 1, [str('scene', 'FeastFall'), str('title', 'Khoi'), str('npc', 'khoi')]);
  } else console.warn('no free tile in front of the P Building for Khoi');
}

// Duy stands at the stadium entrance, beside the path into the running track, and runs Snowman Dash.
{
  const spot = [[stX + 1, stTop + 1], [stX - 1, stTop + 1], [stX + 1, stTop + 2], [stX - 1, stTop + 2], [stX + 2, stTop + 1], [stX - 2, stTop + 1]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN));
  if (spot) {
    const [x, y] = spot;
    deco[idx(x, y)] = 0; blocked[idx(x, y)] = 0;
    point('duy', 'npc', x + 0.5, y + 1, [str('scene', 'SnowmanDash'), str('title', 'Duy'), str('npc', 'duy')]);
  } else console.warn('no free tile by the stadium entrance for Duy');
}

// Huy stands on the lakeside lawn (bottom right, the winding paths by the lake), where the sled hill used to be.
// He plays the 6-7 button mash. Search: a path tile with lawn below it, so he stands just off the path.
let lake = null;
for (let y = H - 1; y > 80 && !lake; y--) for (let x = AXIS + 14; x < AXIS + 40 && !lake; x++) {
  if (walk(x, y) && getS(x, y + 1) === S.LAWN && getS(x + 1, y + 1) === S.LAWN && getS(x, y + 2) === S.LAWN) lake = { x, y };
}
if (lake) {
  point('huy', 'npc', lake.x + 0.5, lake.y + 2, [str('scene', 'SixSeven'), str('title', 'Huy'), str('npc', 'huy')]);
  for (const [x, y] of [[lake.x, lake.y + 1], [lake.x + 1, lake.y + 1], [lake.x, lake.y + 2]]) if (!isFence(x, y)) { deco[idx(x, y)] = 0; blocked[idx(x, y)] = 0; }
} else console.warn('no lakeside spot for Huy');

// Chau (the traveller) waits just inside the main gate, past the gatehouse wing, with her suitcase, the first person you meet when you
// arrive, and runs Christmas Postcards. Her suitcase + signpost sit on the tile to her right (blocked).
{
  const spot = [[AXIS + 6, GATE.y - 2], [AXIS + 7, GATE.y - 2], [AXIS - 7, GATE.y - 2], [AXIS + 6, GATE.y - 3]]
    .find(([x, y]) => isFree(x, y) && isFree(x + 1, y) && getS(x, y) === S.LAWN && getS(x + 1, y) === S.LAWN && !deco[idx(x, y)] && !deco[idx(x + 1, y)] && !isFence(x, y) && !isFence(x + 1, y));
  if (spot) {
    const [x, y] = spot;
    blocked[idx(x + 1, y)] = gid(TILE.BLOCK);
    point('chau', 'npc', x + 0.5, y + 1, [str('scene', 'Postcards'), str('title', 'Chau'), str('npc', 'chau')]);
    console.log(`Chau at ${x},${y} (gate at ${GATE.x},${GATE.y})`);
  } else console.warn('no free tile inside the main gate for Chau');
}

// Quan (the researcher) stands in front of the S block, the right-hand third of the Q/R/S research complex,
// just beside its door, and runs Snow Forecast. The S door sits at the centre of the S facade (see drawQRS).
const QRSb = buildings.find((b) => b.key === 'QRS');
if (QRSb) {
  const bw = Math.floor((QRSb.w * T - T * 2) / 3); // block width in px, as drawn
  const sDoor = Math.floor(QRSb.x + (2 * (bw + T) + bw / 2) / T);
  const fy = QRSb.y + QRSb.h; // the walkable apron in front of the facade
  const spot = [[sDoor + 2, fy], [sDoor - 2, fy], [sDoor + 2, fy + 1], [sDoor - 2, fy + 1], [sDoor + 1, fy + 1], [sDoor, fy + 2]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)]);
  console.log(`S door at ${sDoor},${fy}; Quan at ${spot}`);
  if (spot) {
    const [x, y] = spot;
    blocked[idx(x, y)] = 0;
    point('quan', 'npc', x + 0.5, y + 1, [str('scene', 'SnowForecast'), str('title', 'Quan'), str('npc', 'quan')]);
  } else console.warn('no free tile in front of the S block for Quan');
}

// Kiet (the introvert) hides in the quietest corner of campus: the lawn tile beside a path that is furthest
// from every market booth, the stage, the fountain and the other NPCs (it lands on the riverside walk in the
// far top-right, behind the J dorm). A bench sits next to him.
// He runs the Lost & Found hunt (no minigame scene: the hunt happens on the campus map itself).
{
  const taken = objects.filter((o) => o.type === 'npc').map((o) => [o.x / T, o.y / T]);
  const noisy = [...booths.map((b) => [b.x + 1.5, b.y + 1]), [STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2], [fountain.x, fountain.y], ...taken];
  let best = null;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const ok = (a, b) => isFree(a, b) && getS(a, b) === S.LAWN && !deco[idx(a, b)] && !isFence(a, b) && insideCampus(a, b) && !nearBuilding(a, b, 1);
    // Kiet on (x, y), the bench on (x + 1, y), a path right below both so you can walk up to him
    if (!ok(x, y) || !ok(x + 1, y) || !walk(x, y + 1) || !walk(x + 1, y + 1)) continue;
    const quiet = Math.min(...noisy.map(([a, b]) => Math.hypot(a - x, b - y)));
    if (!best || quiet > best.quiet) best = { x, y, quiet };
  }
  if (best) {
    deco[idx(best.x + 1, best.y)] = gid(TILE.BENCH); blocked[idx(best.x + 1, best.y)] = gid(TILE.BLOCK);
    point('kiet', 'npc', best.x + 0.5, best.y + 1, [str('scene', 'KietHunt'), str('title', 'Kiet'), str('npc', 'kiet')]);
    console.log(`Kiet at ${best.x},${best.y} (${best.quiet.toFixed(1)} tiles from the nearest booth/NPC)`);
  } else console.warn('no quiet spot for Kiet');
}

// Hieu (the gym bro senior) stands just beside the J Building (dorm) door and runs Mirror Check.
// Placed after Kiet so Kiet's quiet corner stays where it was.
const Jb = buildings.find((b) => b.key === 'J');
if (Jb?.door) {
  const { x: dx, y: dy } = Jb.door;
  const spot = [[dx + 2, dy], [dx - 2, dy], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 1, dy + 1], [dx - 1, dy + 1], [dx, dy + 2]]
    .find(([x, y]) => isFree(x, y) && (walk(x, y) || getS(x, y) === S.LAWN) && !deco[idx(x, y)] && !isFence(x, y));
  console.log(`J door at ${dx},${dy}; Hieu at ${spot}`);
  if (spot) {
    const [x, y] = spot;
    point('hieu', 'npc', x + 0.5, y + 1, [str('scene', 'MirrorCheck'), str('title', 'Hieu'), str('npc', 'hieu')]);
  } else console.warn('no free tile next to the J Building door for Hieu');
}
// Snowmen on a few lawns beside busy paths
let placed = 0; seed = 99;
const snowmen = [];
for (let n = 0; n < 4000 && placed < 9; n++) {
  const x = 6 + Math.floor(rnd() * (W - 12)), y = 6 + Math.floor(rnd() * (H - 12));
  if (getS(x, y) !== S.LAWN || bld[idx(x, y)] >= 0 || deco[idx(x, y)] || market[idx(x, y)] || nearBuilding(x, y, 2)) continue;
  if (!pointInPoly(x + 0.5, y + 0.5, campusPoly)) continue;
  if (![[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => walk(x + dx, y + dy))) continue;
  if (snowmen.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 14)) continue;
  snowmen.push([x, y]);
  point(`snowman-${placed}`, 'snowman', x + 0.5, y + 1); placed++;
}

// ---- 9c. more trees ------------------------------------------------------------------
// The real campus is very green (VinUni puts tree cover at most of the site): shade trees line the
// roads, groves fill the park along the lake and river, and more stand on the lawns. Planted last,
// so every NPC, booth and snowman above keeps the spot it already had. Trees here never block
// (you walk under them), but they stay off the ground in front of NPCs, doors and hidden spots so
// a canopy never hides one.
{
  seed = 7;
  const isTree = (x, y) => inMap(x, y) && (walkUnder(deco[idx(x, y)]) || deco[idx(x, y)] === gid(TILE.CYPRESS));
  const treeWithin = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (isTree(x + i, y + j)) return true; return false; };
  // a canopy reaches about 2 tiles up and 1 tile to each side of its trunk
  const shade = new Uint8Array(W * H);
  const keepClear = (cx, cy) => fillRect(Math.floor(cx) - 2, Math.floor(cy) - 1, 5, 5, (x, y) => { if (inMap(x, y)) shade[idx(x, y)] = 1; });
  for (const o of objects) {
    if (o.type === 'building') continue;
    if (o.point) keepClear(o.x / T, o.y / T - 0.5);
    else fillRect(Math.floor(o.x / T) - 1, Math.floor(o.y / T) - 1, Math.ceil(o.width / T) + 2, Math.ceil(o.height / T) + 4, (x, y) => { if (inMap(x, y)) shade[idx(x, y)] = 1; });
  }
  // fixed world points used by src/scenes/HubScene.ts (SECRETS, QUIZ_AT), in px
  for (const [px, py] of [[600, 1780], [730, 830], [600, 1540], [536, 1086], [684, 1000], [904, 700], [1448, 690], [760, 1134], [1494, 300], [542, 1150], [792, 812]]) keepClear(px / T, py / T);
  const canPlant = (x, y) => inMap(x, y) && getS(x, y) === S.LAWN && bld[idx(x, y)] < 0 && !deco[idx(x, y)] && !market[idx(x, y)] && !shade[idx(x, y)]
    && !isFence(x, y) && insideCampus(x, y) && !nearBuilding(x, y, 2) && !treeWithin(x, y, 1)
    && !(Math.abs(x - AXIS) < 9 && y > fountain.y - 8) // fountain, colonnades and gate stay open
    && !(Math.abs(x - AXIS) < 6 && y > 60) // the grand walk keeps its cypress rows
    && !(x >= STAGE.x - 3 && x < STAGE.x + STAGE.w + 3 && y >= STAGE.y - 2 && y < STAGE.y + STAGE.h + 4)
    && !booths.some((b) => x >= b.x - 1 && x <= b.x + BOOTH_W && y >= b.y - 1 && y <= b.y + BOOTH_H + 2);
  const plant = (x, y) => { deco[idx(x, y)] = gid(rnd() < 0.75 ? TILE.ROUND_TREE : TILE.PINE); };
  const touches = (x, y, kind) => [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => getS(x + dx, y + dy) === kind);
  const nearWater = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (getS(x + i, y + j) === S.WATER) return true; return false; };
  let rows = 0, groves = 0, lawns = 0;
  // 1. shade trees in rows along the roads, about every third tile
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!touches(x, y, S.ROAD) || !canPlant(x, y) || treeWithin(x, y, 2)) continue;
    plant(x, y); rows++;
  }
  // 2. groves in the park along the lake and the river
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!nearWater(x, y, 7) || !canPlant(x, y) || rnd() > 0.3) continue;
    plant(x, y); groves++;
  }
  // 3. a few more on every lawn
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!canPlant(x, y) || rnd() > 0.06) continue;
    plant(x, y); lawns++;
  }
  // the new trees are walk-under, so the blocked layer stays as it is
  console.log(`more trees: ${rows} along roads, ${groves} by the water, ${lawns} on lawns`);
}

// ---- 10. write ----------------------------------------------------------------------
const tileProps = [{ id: TILE.BLOCK, properties: [{ name: 'collides', type: 'bool', value: true }] }];
const map = {
  compressionlevel: -1, width: W, height: H, infinite: false, orientation: 'orthogonal', renderorder: 'right-down',
  tiledversion: '1.10.2', type: 'map', version: '1.10', tilewidth: T, tileheight: T,
  nextlayerid: 5, nextobjectid: oid,
  properties: [str('attribution', DATA.attribution)],
  layers: [
    { id: 1, name: 'ground', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: ground },
    { id: 2, name: 'decor', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: deco },
    { id: 3, name: 'blocked', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: false, data: blocked },
    { id: 4, name: 'objects', type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects },
  ],
  tilesets: [{
    firstgid: 1, name: 'campus', image: 'campus-tiles.png', imagewidth: 16 * T, imageheight: 7 * T,
    tilewidth: T, tileheight: T, tilecount: 112, columns: 16, margin: 0, spacing: 0, tiles: tileProps,
  }],
};
writeFileSync(new URL('../public/assets/maps/campus.json', import.meta.url), JSON.stringify(map));
console.log(`wrote public/assets/maps/campus.json (${W}x${H} tiles, ${buildings.length} buildings, ${booths.length} booths, door-less: ${buildings.filter((b) => !b.door && b.key !== 'LINK' && b.key !== 'STAND').map((b) => b.key).join(',') || 'none'})`);
