import Phaser from 'phaser';
import { FONT, TITLE_FONT } from '../scenes/keys';
import { cardBackKey, CARD_H, CARD_W } from './polaroids';
import { PLAYER_KEY } from './sprites';
import { RARITIES, cardLevel, type Polaroid } from '../game/polaroids';

/*
 * One polaroid drawn with Phaser objects (shared by the Memory Board, the pack opening and the finale).
 *
 * Two versions of every card (Khoi, 2026-12-15):
 *   the EXAMPLE  a pixel-art stand-in, drawn here, that sits on the board (polaroidCard / polaroidFace)
 *   the REAL one the team's own photo page (Polaroid.image), only shown when the card is received in a pack or
 *                opened on the board (polaroidReal). Load it first with loadReal().
 */

/** Photo window inside a polaroid (the thick bottom strip holds the title). */
const PHOTO = { x: 6, y: 6, w: CARD_W - 12, h: 80 };
/** Texture key of a real page (by file: the first and upgraded versions of a card are different pages). */
export const polaroidImageKey = (p: Polaroid) => `polaroid-img-${p.image}`;
/** Everyone who can turn up in an example photo (sprite keys = NPC ids). */
const CREW = ['jimmy', 'huy', 'chinh', 'duy', 'chianh', 'duyd', 'nam', 'long', 'kiet', 'bach', 'chau', 'quan', 'khoi', 'hieu'];

/**
 * A polaroid centred on (0, 0): face up (the example photo, title, rarity gem) or the rarity-coloured back with a "?".
 * `n` is the card's index in POLAROIDS; `big` renders text crisp for zooming.
 */
export function polaroidCard(scene: Phaser.Scene, p: Polaroid, n: number, faceUp: boolean, big = false): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  c.add(scene.add.rectangle(3, 4, CARD_W, CARD_H, 0x2b1b3d, 0.35));
  c.add(faceUp ? polaroidFace(scene, p, n, big) : polaroidBack(scene, p, big));
  return c;
}

/** The example version of a card, face up. */
export function polaroidFace(scene: Phaser.Scene, p: Polaroid, n: number, big = false): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  c.add(scene.add.rectangle(0, 0, CARD_W, CARD_H, 0xf8f6f0).setStrokeStyle(1, 0xd9ceb8));
  c.add(examplePhoto(scene, p, n, -CARD_W / 2 + PHOTO.x + PHOTO.w / 2, -CARD_H / 2 + PHOTO.y + PHOTO.h / 2, PHOTO.w, PHOTO.h));
  const title = scene.add.text(0, CARD_H / 2 - 15, p.title, { fontFamily: FONT, fontSize: '15px', color: '#2b1b3d', fontStyle: 'bold' })
    .setOrigin(0.5).setResolution(big ? 3 : 1);
  // long titles shrink to fit the strip
  for (let size = 14; title.width > CARD_W - 16 && size >= 10; size--) title.setFontSize(size);
  c.add(title);
  // rarity gem in the corner of the white strip
  const gem = Phaser.Display.Color.HexStringToColor(RARITIES[p.rarity].stripe).color;
  c.add(scene.add.rectangle(CARD_W / 2 - 7, CARD_H / 2 - 7, 6, 6, gem).setAngle(45).setStrokeStyle(1, 0x2b1b3d));
  // a minigame card upgraded at level 2 gets a gold star sticker on the photo's corner (the first version stays plain)
  if (cardLevel(p) === 2) {
    const sx = -CARD_W / 2 + PHOTO.x + 9, sy = -CARD_H / 2 + PHOTO.y + 9;
    c.add(scene.add.star(sx, sy, 5, 3, 7, 0xf2c14e).setStrokeStyle(1, 0x2b1b3d).setAngle(-12));
  }
  return c;
}

export function polaroidBack(scene: Phaser.Scene, p: Polaroid, big = false): Phaser.GameObjects.Container {
  return scene.add.container(0, 0, [
    scene.add.image(0, 0, cardBackKey(p.rarity)),
    scene.add.text(0, 2, '?', { fontFamily: TITLE_FONT, fontSize: '24px', color: RARITIES[p.rarity].trim }).setOrigin(0.5).setResolution(big ? 3 : 1),
  ]);
}

// ---- the example photo (pixel art) --------------------------------------------------------

/**
 * Pixel-art stand-in for the real photo, styled after the real pages:
 *   first version     Zeref and the NPC against the plain white studio wall
 *   upgraded (lv 2)   the same pair, scrapbooked: garland of lights, a heart, a little letter stuck on
 *   every other card  a group shot in a room inside a striped Christmas frame
 */
function examplePhoto(scene: Phaser.Scene, p: Polaroid, n: number, x: number, y: number, w: number, h: number): Phaser.GameObjects.Container {
  const g = scene.add.container(x, y);
  const lv = cardLevel(p);
  if (lv === 1 || lv === 2) duo(scene, g, p, w, h, lv === 2);
  else group(scene, g, p, n, w, h);
  return g;
}

const sprite = (scene: Phaser.Scene, key: string, x: number, y: number, scale: number) =>
  scene.textures.exists(key) ? scene.add.image(x, y, key, 0).setOrigin(0.5, 1).setScale(scale) : null;

/** Zeref and one NPC side by side, like the team's photo-booth shots. */
function duo(scene: Phaser.Scene, g: Phaser.GameObjects.Container, p: Polaroid, w: number, h: number, festive: boolean): void {
  const floor = h / 2 - 5;
  // studio wall: pale grey-blue, a touch lighter towards the bottom
  g.add(scene.add.rectangle(0, 0, w, h, festive ? 0xf6ead2 : 0xdfe6ee));
  g.add(scene.add.rectangle(0, h / 4, w, h / 2, festive ? 0xfbf2e0 : 0xe9eef3));
  if (festive) {
    // fairy lights strung across the top
    const lights = scene.add.graphics();
    lights.lineStyle(1, 0x2f8f4e);
    lights.beginPath();
    for (let i = 0; i <= 12; i++) {
      const lx = -w / 2 + (i / 12) * w, ly = -h / 2 + 6 + Math.sin(i * 1.1) * 2;
      if (i === 0) lights.moveTo(lx, ly); else lights.lineTo(lx, ly);
    }
    lights.strokePath();
    const bulbs = [0xd23b3b, 0xf2c14e, 0x5ab3e8, 0x7fd18b];
    for (let i = 1; i < 12; i += 2) lights.fillStyle(bulbs[i % 4]).fillRect(-w / 2 + (i / 12) * w - 1, -h / 2 + 6 + Math.sin(i * 1.1) * 2, 3, 3);
    g.add(lights);
  }
  for (const sx of [-17, 17]) g.add(scene.add.ellipse(sx, floor, 26, 5, festive ? 0xd9c7a5 : 0xc4ccd6));
  const z = sprite(scene, PLAYER_KEY, -16, floor, 2);
  const npc = p.npc ? sprite(scene, p.npc, 17, floor, 2) : null;
  if (z) g.add(z);
  if (npc) g.add(npc);
  if (festive) {
    // scrapbook stickers: a heart and a little letter
    const heart = scene.add.graphics();
    heart.fillStyle(0xe85a8a).fillCircle(w / 2 - 12, -h / 2 + 15, 3).fillCircle(w / 2 - 7, -h / 2 + 15, 3)
      .fillTriangle(w / 2 - 15, -h / 2 + 16, w / 2 - 4, -h / 2 + 16, w / 2 - 9.5, -h / 2 + 22);
    g.add(heart);
    const note = scene.add.container(w / 2 - 13, h / 2 - 12).setAngle(8);
    note.add(scene.add.rectangle(0, 0, 20, 16, 0xffffff).setStrokeStyle(1, 0xb8c4d6));
    for (let i = 0; i < 3; i++) note.add(scene.add.rectangle(0, -4 + i * 4, 14, 1, 0x5a7bd6));
    g.add(note);
    const spark = scene.add.graphics({ fillStyle: { color: 0xf2c14e } });
    for (const [sx, sy] of [[-w / 2 + 8, 2], [-2, -h / 2 + 18], [w / 2 - 30, -6]]) { spark.fillRect(sx - 1, sy, 3, 1); spark.fillRect(sx, sy - 1, 1, 3); }
    g.add(spark);
  } else {
    // a soft camera-flash glint in the corner
    g.add(scene.add.rectangle(w / 2 - 8, -h / 2 + 7, 6, 2, 0xffffff, 0.8));
  }
}

/** A group photo: a room, two rows of the crew, a striped Christmas frame. */
function group(scene: Phaser.Scene, g: Phaser.GameObjects.Container, p: Polaroid, n: number, w: number, h: number): void {
  const r = new Phaser.Math.RandomDataGenerator([p.id]);
  const walls = [0x3d5a80, 0x6b4f3a, 0x4a6b5a, 0x5a4a7a, 0x7a5a3a];
  const wall = walls[n % walls.length];
  g.add(scene.add.rectangle(0, 0, w, h, wall));
  g.add(scene.add.rectangle(0, h / 2 - 12, w, 24, Phaser.Display.Color.ValueToColor(wall).darken(25).color)); // floor
  // a window or screen on the back wall
  g.add(scene.add.rectangle(r.between(-20, 20), -h / 2 + 18, 30, 16, 0xdbe9f7, 0.85).setStrokeStyle(1, 0x2b1b3d));
  // who is in it: Zeref plus six of the crew, picked by the card
  const crew = r.shuffle([...CREW]).slice(0, 6);
  crew.splice(r.between(0, 6), 0, PLAYER_KEY);
  const back = crew.slice(0, 4), front = crew.slice(4);
  back.forEach((k, i) => { const s = sprite(scene, k, -27 + i * 18, h / 2 - 16, 1); if (s) g.add(s); });
  front.forEach((k, i) => { const s = sprite(scene, k, -20 + i * 20, h / 2 - 3, 1); if (s) g.add(s); });
  // the frame: candy stripes in the rarity's colours (the real group pages have green/red striped frames)
  const col = Phaser.Display.Color.HexStringToColor(RARITIES[p.rarity].stripe).color;
  const alt = p.rarity === 'legendary' ? 0xfff6c9 : p.rarity === 'epic' ? 0xd23b3b : 0x7fd18b;
  const frame = scene.add.graphics();
  const T = 4;
  for (let i = 0; i * 6 < w + h; i++) {
    frame.fillStyle(i % 2 ? col : alt);
    const s = i * 6;
    if (s < w) { frame.fillRect(-w / 2 + s, -h / 2, Math.min(6, w - s), T); frame.fillRect(-w / 2 + s, h / 2 - T, Math.min(6, w - s), T); }
    if (s < h) { frame.fillRect(-w / 2, -h / 2 + s, T, Math.min(6, h - s)); frame.fillRect(w / 2 - T, -h / 2 + s, T, Math.min(6, h - s)); }
  }
  g.add(frame);
  // a red bow on top
  g.add(scene.add.graphics().fillStyle(0xd23b3b).fillTriangle(-7, -h / 2, -1, -h / 2 + 3, -7, -h / 2 + 6).fillTriangle(7, -h / 2, 1, -h / 2 + 3, 7, -h / 2 + 6).fillRect(-2, -h / 2 + 1, 4, 4));
}

// ---- the real version (the team's photo pages) --------------------------------------------

/** Downscaled copies of each real page (heights in px), so it stays smooth at any size; full size beyond these. */
const SIZES = [320, 640];
const sizedKey = (p: Polaroid, hgt: number) => `${polaroidImageKey(p)}-${hgt}`;

/** True once the card's real page is loaded and ready to draw. */
export const hasReal = (scene: Phaser.Scene, p: Polaroid) => !!p.image && scene.textures.exists(sizedKey(p, SIZES[0]));

/**
 * Loads the real pages of these cards (skips ones already loaded or with no image), then runs `done`.
 * A missing file is just skipped: that card keeps showing its example.
 */
export function loadReal(scene: Phaser.Scene, cards: Polaroid[], done: () => void): void {
  const todo = cards.filter((p) => p.image && !hasReal(scene, p));
  if (!todo.length) { done(); return; }
  for (const p of todo) if (!scene.textures.exists(polaroidImageKey(p))) scene.load.image(polaroidImageKey(p), p.image);
  scene.load.once(Phaser.Loader.Events.COMPLETE, () => {
    for (const p of todo) prepareReal(scene, p);
    done();
  });
  scene.load.start();
}

/** Queue the real pages in a scene's preload(); call prepareReal for each in create(). */
export function preloadReal(scene: Phaser.Scene, cards: Polaroid[]): void {
  for (const p of cards) if (p.image && !scene.textures.exists(polaroidImageKey(p))) scene.load.image(polaroidImageKey(p), p.image);
}

/** Smooth (not pixel-art) filtering for the photo, plus downscaled copies drawn with the browser's best resampling. */
export function prepareReal(scene: Phaser.Scene, p: Polaroid): void {
  const key = polaroidImageKey(p);
  if (!scene.textures.exists(key) || hasReal(scene, p)) return;
  const tex = scene.textures.get(key);
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  const src = tex.getSourceImage() as HTMLImageElement;
  for (const hgt of SIZES) {
    const wid = Math.round((src.width / src.height) * hgt);
    const ct = scene.textures.createCanvas(sizedKey(p, hgt), wid, hgt);
    if (!ct) continue;
    ct.context.imageSmoothingEnabled = true;
    ct.context.imageSmoothingQuality = 'high';
    ct.context.drawImage(src, 0, 0, wid, hgt);
    ct.refresh();
    ct.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
}

/** The texture to draw a real page with when it will be `screenH` px tall on screen. */
export function realKey(scene: Phaser.Scene, p: Polaroid, screenH: number): string {
  for (const hgt of SIZES) if (hgt >= screenH * 0.9 && scene.textures.exists(sizedKey(p, hgt))) return sizedKey(p, hgt);
  return polaroidImageKey(p);
}

/**
 * The real page as an image centred on (0, 0), `displayH` tall in its own space. `screenScale` is how much its
 * container is scaled on screen (picks a crisp texture). Null if it isn't loaded.
 */
export function polaroidReal(scene: Phaser.Scene, p: Polaroid, displayH: number, screenScale = 1): Phaser.GameObjects.Image | null {
  if (!hasReal(scene, p)) return null;
  const img = scene.add.image(0, 0, realKey(scene, p, displayH * screenScale));
  img.setScale(displayH / img.height);
  return img;
}
