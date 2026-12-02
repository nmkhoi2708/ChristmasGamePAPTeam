import Phaser from 'phaser';
import type { HubScene } from './HubScene';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { cardBackKey, CARD_H, CARD_W } from '../gfx/polaroids';
import {
  POLAROIDS, RARITIES, RARITY_ORDER, type BoardState, type Polaroid, collectedCount, isCollected, loadBoard, lockedHint, refreshBoard, saveBoard,
} from '../game/polaroids';
import { sfx } from '../audio/sfx';

const COLS = 7;
const ROWS = 2;
const PER_PAGE = COLS * ROWS;
const GAP_X = 22;
const GAP_Y = 26;
/** Photo window inside a polaroid (the thick bottom strip holds the title). */
const PHOTO = { x: 6, y: 6, w: CARD_W - 12, h: 80 };
/** Sky colours behind the placeholder faces, so the cards don't all look the same. */
const SKIES = [0x5ab3e8, 0x7fd18b, 0xf2c14e, 0xe88a8a, 0xb07af5, 0x6fd6d0, 0xf29e4c];
const imgKey = (p: Polaroid) => `polaroid-img-${p.id}`;

/**
 * The Memory Board view: a cork board of polaroids, opened from the board beside the giant tree.
 * Arrow keys / mouse to pick a card, E or click to look closer, Esc to close.
 */
export class MemoryBoardScene extends Phaser.Scene {
  private hub!: HubScene;
  private state!: BoardState;
  private page = 0;
  private sel = 0;
  /** Cards that were new when the board opened: they keep their NEW sticker until it closes. */
  private fresh = new Set<string>();
  private pageLayer!: Phaser.GameObjects.Container;
  private cards: Phaser.GameObjects.Container[] = [];
  private hintText!: Phaser.GameObjects.Text;
  private pageText!: Phaser.GameObjects.Text;
  private arrows: Phaser.GameObjects.Text[] = [];
  private zoom: Phaser.GameObjects.Container | null = null;
  private openedAt = 0;

  constructor() {
    super(SCENES.board);
  }

  init(data: { hub: HubScene }): void {
    this.hub = data.hub;
    this.page = 0;
    this.sel = 0;
    this.cards = [];
    this.zoom = null;
  }

  preload(): void {
    // Real photos (once Khoi adds them): a missing file just falls back to the placeholder art.
    for (const p of POLAROIDS) if (p.image && !this.textures.exists(imgKey(p))) this.load.image(imgKey(p), p.image);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (f: Phaser.Loader.File) => console.warn(`Memory Board: could not load ${f.src}`));
  }

  create(): void {
    const { width, height } = this.scale;
    this.openedAt = this.time.now;
    this.state = loadBoard();
    refreshBoard(this.state);
    this.fresh = new Set(this.state.collected.filter((id) => !this.state.seen.includes(id)));
    this.state.seen = [...this.state.collected];
    saveBoard(this.state);

    this.add.rectangle(0, 0, width, height, 0x0b1626, 0.78).setOrigin(0).setInteractive();
    // the board itself: wooden frame, cork, a garland along the top
    const bw = COLS * CARD_W + (COLS - 1) * GAP_X + 84, bh = 420;
    const bx = (width - bw) / 2, by = 24;
    this.add.rectangle(bx - 8, by - 8, bw + 16, bh + 16, 0x6b4329).setOrigin(0).setStrokeStyle(3, 0x2b1b3d);
    this.add.rectangle(bx, by, bw, bh, 0xc9925a).setOrigin(0);
    const speck = this.add.graphics({ fillStyle: { color: 0xa8723f } });
    const rnd = new Phaser.Math.RandomDataGenerator(['cork']);
    for (let i = 0; i < 260; i++) speck.fillRect(bx + rnd.between(0, bw - 3), by + rnd.between(0, bh - 3), 3, 3);
    const garland = this.add.graphics();
    for (let x = bx; x < bx + bw; x += 14) {
      garland.fillStyle(0x2f8f4e).fillCircle(x + 7, by + 2, 8);
      garland.fillStyle([0xd23b3b, 0xf2c14e, 0x5ab3e8][(x / 14) % 3 | 0]).fillCircle(x + 7, by + 8, 3);
    }

    this.add.text(width / 2, by + 26, 'MEMORY BOARD', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' })
      .setOrigin(0.5).setShadow(2, 2, '#2b1b3d', 0, true, true);
    this.add.text(width / 2, by + 48, `${collectedCount(this.state)} / ${POLAROIDS.length} polaroids collected`, { fontFamily: FONT, fontSize: '16px', color: '#fff3d6' })
      .setOrigin(0.5).setShadow(1, 1, '#2b1b3d', 0, true, true);
    // per-rarity tally, each in its card-back colour
    const tallies = RARITY_ORDER.filter((r) => POLAROIDS.some((p) => p.rarity === r)).map((r) => {
      const all = POLAROIDS.filter((p) => p.rarity === r);
      const got = all.filter((p) => isCollected(this.state, p.id)).length;
      return this.add.text(0, by + bh - 62, `${RARITIES[r].label} ${got}/${all.length}`, {
        fontFamily: FONT, fontSize: '15px', color: '#ffffff', backgroundColor: RARITIES[r].back, padding: { x: 6, y: 2 },
      }).setOrigin(0, 0.5);
    });
    const tw = tallies.reduce((n, t) => n + t.width, 0) + (tallies.length - 1) * 10;
    let tx0 = (width - tw) / 2;
    for (const t of tallies) { t.setX(tx0); tx0 += t.width + 10; }

    this.pageLayer = this.add.container(0, 0);
    this.hintText = this.add.text(width / 2, by + bh - 28, '', { fontFamily: FONT, fontSize: '18px', color: '#ffffff', backgroundColor: '#0b1626cc', padding: { x: 10, y: 4 } })
      .setOrigin(0.5);
    this.pageText = this.add.text(bx + bw - 14, by + 26, '', { fontFamily: FONT, fontSize: '16px', color: '#fff3d6' }).setOrigin(1, 0.5);
    const arrow = (x: number, label: string, dir: number) => {
      const t = this.add.text(x, by + 210, label, { fontFamily: TITLE_FONT, fontSize: '24px', color: '#f2c14e' }).setOrigin(0.5)
        .setShadow(2, 2, '#2b1b3d', 0, true, true).setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => this.turnPage(dir));
      return t;
    };
    this.arrows = [arrow(bx + 20, '<', -1), arrow(bx + bw - 20, '>', 1)];
    this.add.text(width / 2, height - 18, 'Arrows / mouse: choose   E / click: look closer   Esc: close', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' })
      .setOrigin(0.5);

    const close = this.add.text(bx + bw + 4, by - 4, 'X', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff', backgroundColor: '#9e2a2a', padding: { x: 6, y: 5 } })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => this.close());

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.move(-1, 0));
    kb.on('keydown-RIGHT', () => this.move(1, 0));
    kb.on('keydown-UP', () => this.move(0, -1));
    kb.on('keydown-DOWN', () => this.move(0, 1));
    kb.on('keydown-A', () => this.move(-1, 0));
    kb.on('keydown-D', () => this.move(1, 0));
    kb.on('keydown-W', () => this.move(0, -1));
    kb.on('keydown-S', () => this.move(0, 1));
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.activate());
    kb.on('keydown-ESC', () => (this.zoom ? this.closeZoom() : this.close()));

    // start on the first new card, if there is one
    const firstNew = POLAROIDS.findIndex((p) => this.fresh.has(p.id));
    if (firstNew >= 0) { this.page = Math.floor(firstNew / PER_PAGE); this.sel = firstNew; }
    this.drawPage();
    if (this.fresh.size) sfx.good();
  }

  private get pages(): number {
    return Math.max(1, Math.ceil(POLAROIDS.length / PER_PAGE));
  }

  private drawPage(): void {
    this.pageLayer.removeAll(true);
    this.cards = [];
    const { width } = this.scale;
    const start = this.page * PER_PAGE;
    const list = POLAROIDS.slice(start, start + PER_PAGE);
    const rowW = COLS * CARD_W + (COLS - 1) * GAP_X;
    const x0 = (width - rowW) / 2 + CARD_W / 2;
    const y0 = 24 + 74 + CARD_H / 2 + 6;
    list.forEach((p, i) => {
      const n = start + i;
      const col = i % COLS, row = Math.floor(i / COLS);
      const card = this.makeCard(p, n);
      card.setPosition(x0 + col * (CARD_W + GAP_X), y0 + row * (CARD_H + GAP_Y));
      card.setAngle(((n * 37) % 9) - 4);
      card.setSize(CARD_W, CARD_H).setInteractive({ useHandCursor: true });
      card.on('pointerover', () => { if (!this.zoom) this.select(n); });
      card.on('pointerdown', () => { if (!this.zoom) { this.select(n); this.activate(true); } });
      this.pageLayer.add(card);
      this.cards.push(card);
    });
    this.pageText.setText(this.pages > 1 ? `Page ${this.page + 1}/${this.pages}` : '');
    this.arrows[0].setVisible(this.page > 0);
    this.arrows[1].setVisible(this.page < this.pages - 1);
    this.select(Phaser.Math.Clamp(this.sel, start, start + list.length - 1));
  }

  /** One polaroid, centred on (0, 0): face up if collected, card back with a "?" if not. */
  private makeCard(p: Polaroid, n: number, big = false): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const got = isCollected(this.state, p.id);
    const shadow = this.add.rectangle(3, 4, CARD_W, CARD_H, 0x2b1b3d, 0.35);
    c.add(shadow);
    if (got) {
      const frame = this.add.rectangle(0, 0, CARD_W, CARD_H, 0xf8f6f0).setStrokeStyle(1, 0xd9ceb8);
      c.add(frame);
      c.add(this.photo(p, n, -CARD_W / 2 + PHOTO.x + PHOTO.w / 2, -CARD_H / 2 + PHOTO.y + PHOTO.h / 2, PHOTO.w, PHOTO.h));
      const title = this.add.text(0, CARD_H / 2 - 15, p.title, { fontFamily: FONT, fontSize: '15px', color: '#2b1b3d', fontStyle: 'bold' })
        .setOrigin(0.5).setResolution(big ? 3 : 1);
      // long titles shrink to fit the strip
      for (let size = 14; title.width > CARD_W - 16 && size >= 10; size--) title.setFontSize(size);
      c.add(title);
      // rarity gem in the corner of the white strip
      const gem = Phaser.Display.Color.HexStringToColor(RARITIES[p.rarity].stripe).color;
      c.add(this.add.rectangle(CARD_W / 2 - 7, CARD_H / 2 - 7, 6, 6, gem).setAngle(45).setStrokeStyle(1, 0x2b1b3d));
    } else {
      c.add(this.add.image(0, 0, cardBackKey(p.rarity)));
      c.add(this.add.text(0, 2, '?', { fontFamily: TITLE_FONT, fontSize: '24px', color: RARITIES[p.rarity].trim }).setOrigin(0.5).setResolution(big ? 3 : 1));
    }
    if (!big) {
      // pushpin
      c.add(this.add.circle(0, -CARD_H / 2 + 3, 5, 0xd23b3b).setStrokeStyle(1, 0x2b1b3d));
      c.add(this.add.circle(-1.5, -CARD_H / 2 + 1.5, 1.5, 0xffffff, 0.8));
      if (this.fresh.has(p.id)) {
        const tag = this.add.text(CARD_W / 2 - 4, -CARD_H / 2 + 8, 'NEW', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#2b1b3d', backgroundColor: '#f2c14e', padding: { x: 4, y: 3 } })
          .setOrigin(0.5).setAngle(18);
        this.tweens.add({ targets: tag, scale: 1.2, yoyo: true, repeat: -1, duration: 500 });
        c.add(tag);
      }
    }
    return c;
  }

  /** The photo: the real image cropped to fill, or placeholder art (the NPC's face on a snowy sky). */
  private photo(p: Polaroid, n: number, x: number, y: number, w: number, h: number): Phaser.GameObjects.GameObject {
    if (p.image && this.textures.exists(imgKey(p))) {
      const img = this.add.image(x, y, imgKey(p));
      const s = Math.max(w / img.width, h / img.height);
      const cw = w / s, ch = h / s;
      img.setScale(s).setCrop((img.width - cw) / 2, (img.height - ch) / 2, cw, ch);
      return img;
    }
    const g = this.add.container(x, y);
    g.add(this.add.rectangle(0, 0, w, h, SKIES[n % SKIES.length]));
    g.add(this.add.rectangle(0, h / 2 - h * 0.14, w, h * 0.28, 0xe8f1fb)); // snowy ground
    const flakes = this.add.graphics({ fillStyle: { color: 0xffffff, alpha: 0.9 } });
    const r = new Phaser.Math.RandomDataGenerator([p.id]);
    const dot = Math.max(1, Math.round(w / 42));
    for (let i = 0; i < 14; i++) flakes.fillRect(r.between(-w / 2, w / 2 - dot), r.between(-h / 2, h / 4), dot, dot);
    g.add(flakes);
    const face = p.npc ? `${p.npc}-portrait` : '';
    if (face && this.textures.exists(face)) {
      const f = this.add.image(0, h / 2, face).setOrigin(0.5, 1);
      f.setScale(Math.floor((h * 0.9) / f.height));
      g.add(f);
    } else {
      g.add(this.add.text(0, 0, '*', { fontFamily: TITLE_FONT, fontSize: `${Math.round(h / 3)}px`, color: '#ffffff' }).setOrigin(0.5));
    }
    return g;
  }

  private select(n: number): void {
    this.sel = n;
    const start = this.page * PER_PAGE;
    this.cards.forEach((c, i) => {
      const on = start + i === n;
      this.tweens.killTweensOf(c);
      this.tweens.add({ targets: c, scale: on ? 1.1 : 1, duration: 120, ease: 'Quad.easeOut' });
      c.setDepth(on ? 1 : 0);
    });
    this.pageLayer.sort('depth');
    const p = POLAROIDS[n];
    if (!p) return;
    const tier = RARITIES[p.rarity].label;
    this.hintText.setText(isCollected(this.state, p.id) ? `${p.title} (${tier})  E to look closer` : `${tier}, locked: ${lockedHint(p)}`);
  }

  private move(dx: number, dy: number): void {
    if (this.zoom) return;
    const start = this.page * PER_PAGE;
    const i = this.sel - start;
    const col = i % COLS + dx;
    const row = Phaser.Math.Clamp(Math.floor(i / COLS) + dy, 0, ROWS - 1);
    // walking off the left/right edge turns the page
    if (col < 0) { if (this.page > 0) this.turnPage(-1, start - PER_PAGE + row * COLS + COLS - 1); return; }
    if (col >= COLS) { if (this.page < this.pages - 1) this.turnPage(1, start + PER_PAGE + row * COLS); return; }
    const n = start + row * COLS + col;
    if (n >= POLAROIDS.length || n === this.sel) return;
    sfx.talk();
    this.select(n);
  }

  private turnPage(dir: number, target?: number): void {
    const next = Phaser.Math.Clamp(this.page + dir, 0, this.pages - 1);
    if (next === this.page) return;
    this.page = next;
    const start = next * PER_PAGE;
    this.sel = Phaser.Math.Clamp(target ?? start, start, Math.min(POLAROIDS.length, start + PER_PAGE) - 1);
    this.drawPage();
  }

  private activate(fromClick = false): void {
    // ignore the same key press that opened the board
    if (!fromClick && this.time.now - this.openedAt < 200) return;
    if (this.zoom) { this.closeZoom(); return; }
    const p = POLAROIDS[this.sel];
    if (p) this.openZoom(p);
  }

  /** A closer look at one card: the big polaroid with its caption, or the back with how to earn it. */
  private openZoom(p: Polaroid): void {
    const { width, height } = this.scale;
    const got = isCollected(this.state, p.id);
    const dim = this.add.rectangle(0, 0, width, height, 0x0b1626, 0.9).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.closeZoom());
    const scale = 3;
    const card = this.makeCard(p, this.sel, true).setScale(scale).setAngle(-2);
    const cardX = got ? width / 2 - 170 : width / 2;
    card.setPosition(cardX, height / 2 - 6);
    const parts: Phaser.GameObjects.GameObject[] = [dim, card];
    if (got) {
      const tx = width / 2 + 10;
      parts.push(
        this.add.rectangle(tx - 18, height / 2 - 144, 372, 290, 0x1e3a66, 0.97).setOrigin(0).setStrokeStyle(2, 0xf2c14e),
        this.add.text(tx, height / 2 - 132, RARITIES[p.rarity].label.toUpperCase(), { fontFamily: TITLE_FONT, fontSize: '8px', color: '#ffffff', backgroundColor: RARITIES[p.rarity].back, padding: { x: 4, y: 3 } }),
        this.add.text(tx, height / 2 - 112, p.title, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e', wordWrap: { width: 330 } }),
        this.add.text(tx, height / 2 - 76, p.caption, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', wordWrap: { width: 330 }, lineSpacing: 6 }),
      );
    } else {
      parts.push(this.add.text(width / 2, height - 40, `${RARITIES[p.rarity].label}, locked: ${lockedHint(p)}`, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#0b1626cc', padding: { x: 10, y: 4 } }).setOrigin(0.5));
    }
    this.zoom = this.add.container(0, 0, parts).setDepth(10);
    card.setScale(scale * 0.6).setAlpha(0);
    this.tweens.add({ targets: card, scale, alpha: 1, duration: 180, ease: 'Back.easeOut' });
    sfx.talk();
  }

  private closeZoom(): void {
    this.zoom?.destroy();
    this.zoom = null;
  }

  private close(): void {
    this.hub.closeBoard();
    this.scene.stop();
  }
}
