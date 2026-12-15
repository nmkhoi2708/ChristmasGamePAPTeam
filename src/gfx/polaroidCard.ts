import Phaser from 'phaser';
import { FONT, TITLE_FONT } from '../scenes/keys';
import { cardBackKey, CARD_H, CARD_W } from './polaroids';
import { RARITIES, cardLevel, type Polaroid } from '../game/polaroids';

/* One polaroid drawn with Phaser objects (shared by the Memory Board and the pack opening). */

/** Photo window inside a polaroid (the thick bottom strip holds the title). */
const PHOTO = { x: 6, y: 6, w: CARD_W - 12, h: 80 };
/** Sky colours behind the placeholder faces, so the cards don't all look the same. */
const SKIES = [0x5ab3e8, 0x7fd18b, 0xf2c14e, 0xe88a8a, 0xb07af5, 0x6fd6d0, 0xf29e4c];
export const polaroidImageKey = (p: Polaroid) => `polaroid-img-${p.id}`;

/**
 * A polaroid centred on (0, 0): face up (photo, title, rarity gem) or the rarity-coloured back with a "?".
 * `n` is the card's index in POLAROIDS (picks the placeholder sky); `big` renders text crisp for zooming.
 */
export function polaroidCard(scene: Phaser.Scene, p: Polaroid, n: number, faceUp: boolean, big = false): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  c.add(scene.add.rectangle(3, 4, CARD_W, CARD_H, 0x2b1b3d, 0.35));
  c.add(faceUp ? polaroidFace(scene, p, n, big) : polaroidBack(scene, p, big));
  return c;
}

export function polaroidFace(scene: Phaser.Scene, p: Polaroid, n: number, big = false): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  c.add(scene.add.rectangle(0, 0, CARD_W, CARD_H, 0xf8f6f0).setStrokeStyle(1, 0xd9ceb8));
  c.add(photo(scene, p, n, -CARD_W / 2 + PHOTO.x + PHOTO.w / 2, -CARD_H / 2 + PHOTO.y + PHOTO.h / 2, PHOTO.w, PHOTO.h));
  const title = scene.add.text(0, CARD_H / 2 - 15, p.title, { fontFamily: FONT, fontSize: '15px', color: '#2b1b3d', fontStyle: 'bold' })
    .setOrigin(0.5).setResolution(big ? 3 : 1);
  // long titles shrink to fit the strip
  for (let size = 14; title.width > CARD_W - 16 && size >= 10; size--) title.setFontSize(size);
  c.add(title);
  // rarity gem in the corner of the white strip
  const gem = Phaser.Display.Color.HexStringToColor(RARITIES[p.rarity].stripe).color;
  c.add(scene.add.rectangle(CARD_W / 2 - 7, CARD_H / 2 - 7, 6, 6, gem).setAngle(45).setStrokeStyle(1, 0x2b1b3d));
  // a minigame's level 2 memory gets a gold star sticker on the photo's corner (the level 1 snapshot stays plain)
  if (cardLevel(p) === 2) {
    const sx = -CARD_W / 2 + PHOTO.x + 9, sy = -CARD_H / 2 + PHOTO.y + 9;
    const star = scene.add.star(sx, sy, 5, 3, 7, 0xf2c14e).setStrokeStyle(1, 0x2b1b3d).setAngle(-12);
    c.add(star);
  }
  return c;
}

export function polaroidBack(scene: Phaser.Scene, p: Polaroid, big = false): Phaser.GameObjects.Container {
  return scene.add.container(0, 0, [
    scene.add.image(0, 0, cardBackKey(p.rarity)),
    scene.add.text(0, 2, '?', { fontFamily: TITLE_FONT, fontSize: '24px', color: RARITIES[p.rarity].trim }).setOrigin(0.5).setResolution(big ? 3 : 1),
  ]);
}

/** The photo: the real image cropped to fill, or placeholder art (the NPC's face on a snowy sky). */
function photo(scene: Phaser.Scene, p: Polaroid, n: number, x: number, y: number, w: number, h: number): Phaser.GameObjects.GameObject {
  if (p.image && scene.textures.exists(polaroidImageKey(p))) {
    const img = scene.add.image(x, y, polaroidImageKey(p));
    const s = Math.max(w / img.width, h / img.height);
    const cw = w / s, ch = h / s;
    img.setScale(s).setCrop((img.width - cw) / 2, (img.height - ch) / 2, cw, ch);
    return img;
  }
  const g = scene.add.container(x, y);
  g.add(scene.add.rectangle(0, 0, w, h, SKIES[n % SKIES.length]));
  g.add(scene.add.rectangle(0, h / 2 - h * 0.14, w, h * 0.28, 0xe8f1fb)); // snowy ground
  const flakes = scene.add.graphics({ fillStyle: { color: 0xffffff, alpha: 0.9 } });
  const r = new Phaser.Math.RandomDataGenerator([p.id]);
  const dot = Math.max(1, Math.round(w / 42));
  // a level 1 snapshot is the plain version: no falling snow
  const count = cardLevel(p) === 1 ? 0 : 14;
  for (let i = 0; i < count; i++) flakes.fillRect(r.between(-w / 2, w / 2 - dot), r.between(-h / 2, h / 4), dot, dot);
  g.add(flakes);
  const face = p.npc ? `${p.npc}-portrait` : '';
  if (face && scene.textures.exists(face)) {
    const f = scene.add.image(0, h / 2, face).setOrigin(0.5, 1);
    f.setScale(Math.floor((h * 0.9) / f.height));
    g.add(f);
  } else {
    g.add(scene.add.text(0, 0, '*', { fontFamily: TITLE_FONT, fontSize: `${Math.round(h / 3)}px`, color: '#ffffff' }).setOrigin(0.5));
  }
  return g;
}
