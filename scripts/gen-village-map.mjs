// Generates public/assets/maps/village.json in Tiled JSON format.
// The output opens in Tiled (https://www.mapeditor.org/), so once the team has
// real art you can stop using this script and edit the map by hand in Tiled.
import { writeFileSync } from 'node:fs';

const W = 40, H = 30, T = 16;
// Tile ids (Tiled gid, firstgid = 1). Must match src/gfx/tileset.ts
const SNOW = 1, SNOW2 = 2, PATH = 3, ICE = 4, TREE = 5, WALL = 6, ROOF = 7, FENCE = 8, DOOR = 9, ROCK = 10;

const ground = new Array(W * H).fill(SNOW);
const deco = new Array(W * H).fill(0);
const set = (layer, x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) layer[y * W + x] = v; };
const rect = (layer, x, y, w, h, v) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(layer, x + i, y + j, v); };

// deterministic sparkle
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < ground.length; i++) if (rnd() < 0.08) ground[i] = SNOW2;

// Paths: a cross through the plaza
rect(ground, 3, 14, 34, 3, PATH);
rect(ground, 18, 3, 3, 24, PATH);
rect(ground, 15, 11, 9, 9, PATH); // plaza

// Frozen pond bottom-right
rect(ground, 27, 20, 9, 6, ICE);
rect(ground, 28, 19, 7, 1, ICE);
rect(ground, 28, 26, 7, 1, ICE);

// Border trees
for (let x = 0; x < W; x++) { set(deco, x, 0, TREE); set(deco, x, H - 1, TREE); }
for (let y = 0; y < H; y++) { set(deco, 0, y, TREE); set(deco, W - 1, y, TREE); }

// Houses: roof (2 rows) + wall (2 rows) with a door in the middle of the bottom row
const portals = [];
function house(x, y, w, scene, title, ready) {
  rect(deco, x, y, w, 2, ROOF);
  rect(deco, x, y + 2, w, 2, WALL);
  const dx = x + Math.floor(w / 2);
  set(deco, dx, y + 3, DOOR);
  rect(ground, dx, y + 4, 1, 14 - (y + 4) > 0 ? 14 - (y + 4) : 1, PATH);
  // Portal: a strip just in front of the door, overlapping it slightly so standing at the door counts
  portals.push({ x: dx * T - T / 2, y: (y + 4) * T - 6, w: T * 2, h: T + 6, scene, title, ready });
}
house(4, 4, 7, 'SnowballToss', 'Snowball Toss', true);
house(28, 4, 7, 'SledRace', 'Sled Race', false);
house(4, 20, 7, 'PresentStack', 'Present Stacking', false);
// The bottom-left house's door faces down, so a path wraps around to it
rect(ground, 3, 17, 1, 8, PATH);
rect(ground, 3, 24, 5, 1, PATH);

// Scattered trees and rocks
const trees = [[13, 4], [14, 6], [24, 5], [25, 8], [12, 22], [14, 25], [23, 23], [24, 26], [3, 11], [36, 11], [36, 18], [2, 26], [16, 27]];
trees.forEach(([x, y]) => set(deco, x, y, TREE));
[[26, 12], [12, 18], [32, 17]].forEach(([x, y]) => set(deco, x, y, ROCK));

// Fence around the pond, with gaps on the left side
for (let x = 26; x <= 36; x++) { set(deco, x, 18, FENCE); set(deco, x, 27, FENCE); }
for (let y = 18; y <= 27; y++) set(deco, 37, y, FENCE);
for (let y = 18; y <= 27; y++) if (y < 21 || y > 24) set(deco, 26, y, FENCE);

// Plaza tree (the big centrepiece is drawn as a sprite in HubScene)
const objects = [
  { id: 1, name: 'spawn', type: 'spawn', x: 19.5 * T, y: 17 * T, width: 0, height: 0, point: true, rotation: 0, visible: true },
  { id: 2, name: 'giant-tree', type: 'landmark', x: 19.5 * T, y: 13 * T, width: 0, height: 0, point: true, rotation: 0, visible: true },
  ...portals.map((p, i) => ({
    id: 10 + i, name: p.title, type: 'portal', x: p.x, y: p.y, width: p.w, height: p.h, rotation: 0, visible: true,
    properties: [
      { name: 'scene', type: 'string', value: p.scene },
      { name: 'title', type: 'string', value: p.title },
      { name: 'ready', type: 'bool', value: p.ready },
    ],
  })),
];

const collides = [TREE, WALL, ROOF, FENCE, DOOR, ROCK];
const map = {
  compressionlevel: -1, height: H, width: W, infinite: false, orientation: 'orthogonal', renderorder: 'right-down',
  tiledversion: '1.10.2', type: 'map', version: '1.10', tilewidth: T, tileheight: T,
  nextlayerid: 4, nextobjectid: 20,
  layers: [
    { id: 1, name: 'ground', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: ground },
    { id: 2, name: 'decor', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: deco },
    { id: 3, name: 'objects', type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects },
  ],
  tilesets: [{
    firstgid: 1, name: 'village', image: 'village-tiles.png', imagewidth: 10 * T, imageheight: T,
    tilewidth: T, tileheight: T, tilecount: 10, columns: 10, margin: 0, spacing: 0,
    tiles: collides.map((gid) => ({ id: gid - 1, properties: [{ name: 'collides', type: 'bool', value: true }] })),
  }],
};

writeFileSync(new URL('../public/assets/maps/village.json', import.meta.url), JSON.stringify(map));
console.log('wrote public/assets/maps/village.json');
