import Phaser from 'phaser';
import type { HubScene } from './HubScene';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { CARD_H, CARD_W } from '../gfx/polaroids';
import { loadReal, polaroidCard, polaroidReal, realKey } from '../gfx/polaroidCard';
import {
  POLAROIDS, RARITIES, RARITY_ORDER, type BoardState, type Polaroid, cardLevel, cardView, collectedCount, isCollected, upgradeHint, loadBoard, lockedHint, refreshBoard, saveBoard,
} from '../game/polaroids';
import { sfx } from '../audio/sfx';
import { resetPolaroids, resetQuests } from '../game/reset';

const COLS = 7;
const ROWS = 2;
const PER_PAGE = COLS * ROWS;
const GAP_X = 22;
const GAP_Y = 26;
/** Height of a real photo page in the close-up at zoom 1; the mouse wheel zooms it up to MAX_ZOOM times that. */
const FIT_H = 470;
const MAX_ZOOM = 5;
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
  /** The real photo page in the close-up (null while it loads, or for a card without one). */
  private real: { p: Polaroid; page: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; z: number; home: { x: number; y: number }; drag: { x: number; y: number } | null } | null = null;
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
    this.real = null;
  }

  preload(): void {
    // (real photo pages load one at a time when a card is opened: see openZoom)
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
    this.add.text(width / 2, height - 18, 'Arrows / mouse: choose   E / click: look closer   R: reset   Esc: close', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' })
      .setOrigin(0.5);

    const close = this.add.text(bx + bw + 4, by - 4, 'X', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff', backgroundColor: '#9e2a2a', padding: { x: 6, y: 5 } })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => this.close());

    const reset = this.add.text(bx + 14, by + bh - 28, 'Reset progress', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', backgroundColor: '#6b4329', padding: { x: 8, y: 4 } })
      .setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    reset.on('pointerover', () => reset.setBackgroundColor('#9e2a2a'));
    reset.on('pointerout', () => reset.setBackgroundColor('#6b4329'));
    reset.on('pointerdown', () => { if (!this.zoom) this.openReset(); });
    this.input.keyboard!.on('keydown-R', () => { if (!this.zoom) this.openReset(); });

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
    // zooming a real photo page: mouse wheel (towards the pointer), + / - / 0 keys, drag to move it around
    this.input.on('wheel', (ptr: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomReal(dy < 0 ? 1.2 : 1 / 1.2, ptr.x, ptr.y));
    kb.on('keydown', (e: KeyboardEvent) => {
      const { width, height } = this.scale;
      if (e.key === '+' || e.key === '=') this.zoomReal(1.25, width / 2, height / 2);
      else if (e.key === '-' || e.key === '_') this.zoomReal(1 / 1.25, width / 2, height / 2);
      else if (e.key === '0') this.zoomReal(0, width / 2, height / 2);
    });
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => this.dragReal(ptr));
    this.input.on('pointerup', () => { if (this.real) this.real.drag = null; });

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

  /** One polaroid on the board: the shared card plus a pushpin and, for new ones, a NEW sticker. */
  private makeCard(p: Polaroid, n: number, big = false): Phaser.GameObjects.Container {
    // drawn as the player has it: the first version of a minigame card until level 2 upgrades it
    const c = polaroidCard(this, cardView(p, this.state), n, isCollected(this.state, p.id), big);
    if (!big) {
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
    const v = cardView(p, this.state);
    this.hintText.setText(isCollected(this.state, p.id) ? `${v.title} (${tierLabel(v)})  E to look closer` : `${tierLabel(v)}, locked: ${lockedHint(p)}`);
  }

  private move(dx: number, dy: number): void {
    if (this.zoom) { if (dx) this.stepZoom(dx); return; }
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
  private openZoom(card0: Polaroid): void {
    const { width, height } = this.scale;
    const p = cardView(card0, this.state);
    const got = isCollected(this.state, p.id);
    const dim = this.add.rectangle(0, 0, width, height, 0x0b1626, 0.9).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.closeZoom());
    const scale = 3;
    const card = this.makeCard(card0, this.sel, true).setScale(scale).setAngle(-2);
    const cardX = got ? width / 2 - 170 : width / 2;
    card.setPosition(cardX, height / 2 - 6);
    const parts: Phaser.GameObjects.GameObject[] = [dim, card];
    if (got) {
      // no caption box (Khoi, 2026-12-15): just the name and the short line beside the photo
      const tx = width / 2 + 10;
      parts.push(
        this.add.text(tx, height / 2 - 60, tierLabel(p).toUpperCase(), { fontFamily: TITLE_FONT, fontSize: '8px', color: '#ffffff', backgroundColor: RARITIES[p.rarity].back, padding: { x: 4, y: 3 } }),
        this.add.text(tx, height / 2 - 38, p.title, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e', wordWrap: { width: 330 } }),
        this.add.text(tx, height / 2 - 6, p.caption, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', wordWrap: { width: 330 }, lineSpacing: 6 }),
      );
      // a first version says how to upgrade it
      const up = upgradeHint(card0, this.state);
      if (up) {
        parts.push(this.add.text(tx, height / 2 + 60, `${up}.`, { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', wordWrap: { width: 330 } }));
      }
    } else {
      parts.push(this.add.text(width / 2, height - 40, `${tierLabel(p)}, locked: ${lockedHint(card0)}`, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#0b1626cc', padding: { x: 10, y: 4 } }).setOrigin(0.5));
    }
    // < > on both sides: flip to the previous / next card without going back to the board (Khoi, 2026-12-16)
    const side = (x: number, label: string, dir: number) => {
      const t = this.add.text(x, height / 2, label, {
        fontFamily: TITLE_FONT, fontSize: '28px', color: '#f2c14e', backgroundColor: '#0b1626cc', padding: { x: 10, y: 12 },
      }).setOrigin(0.5).setShadow(2, 2, '#2b1b3d', 0, true, true).setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setColor('#ffffff'));
      t.on('pointerout', () => t.setColor('#f2c14e'));
      t.on('pointerdown', () => this.stepZoom(dir));
      return t;
    };
    const arrows: Phaser.GameObjects.Text[] = [];
    if (this.sel > 0) arrows.push(side(28, '<', -1));
    if (this.sel < POLAROIDS.length - 1) arrows.push(side(width - 28, '>', 1));
    const zoom = this.add.container(0, 0, parts).setDepth(10);
    this.zoom = zoom;
    card.setScale(scale * 0.6).setAlpha(0);
    this.tweens.add({ targets: card, scale, alpha: 1, duration: 180, ease: 'Back.easeOut' });
    sfx.talk();
    // the board shows the pixel example; opening a collected card reveals the real photo page
    if (got && p.image) {
      const loading = this.add.text(cardX, height / 2 + 190, 'developing...', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' }).setOrigin(0.5);
      zoom.add(loading);
      loadReal(this, [p], () => {
        if (this.zoom !== zoom) return; // closed while it loaded
        loading.destroy();
        this.showReal(p, card, width / 2 - 205, height / 2 - 4);
        for (const a of arrows) zoom.bringToTop(a);
      });
    }
    zoom.add(arrows);
  }

  /** In the close-up: show the previous (-1) or next (+1) card, turning the board page underneath if needed. */
  private stepZoom(dir: number): void {
    const n = this.sel + dir;
    if (n < 0 || n >= POLAROIDS.length) return;
    this.closeZoom();
    const page = Math.floor(n / PER_PAGE);
    this.sel = n;
    if (page !== this.page) { this.page = page; this.drawPage(); } else this.select(n);
    this.openZoom(POLAROIDS[n]);
  }

  /** Swaps the example card in the close-up for the real photo page, with a camera-flash reveal. */
  private showReal(p: Polaroid, card: Phaser.GameObjects.Container, x: number, y: number): void {
    const img = polaroidReal(this, p, FIT_H);
    if (!img || !this.zoom) return;
    const { width, height } = this.scale;
    const shadow = this.add.rectangle(5, 7, img.displayWidth, img.displayHeight, 0x000000, 0.35);
    const page = this.add.container(x, y, [shadow, img]).setAlpha(0);
    img.setInteractive({ useHandCursor: true });
    img.on('pointerdown', (ptr: Phaser.Input.Pointer) => { if (this.real) this.real.drag = { x: ptr.x - page.x, y: ptr.y - page.y }; });
    const help = this.add.text(width / 2, height - 14, '< >: previous / next   Scroll: zoom   Drag: move   0: reset   Esc: close', {
      fontFamily: FONT, fontSize: '16px', color: '#ffffff', backgroundColor: '#0b1626cc', padding: { x: 10, y: 3 },
    }).setOrigin(0.5, 1).setDepth(1);
    const flash = this.add.rectangle(0, 0, width, height, 0xffffff, 0).setOrigin(0);
    this.zoom.add([page, help, flash]);
    this.real = { p, page, img, z: 1, home: { x, y }, drag: null };
    this.tweens.add({ targets: card, alpha: 0, scale: card.scale * 1.08, duration: 220, onComplete: () => card.setVisible(false) });
    this.tweens.add({ targets: page, alpha: 1, duration: 260 });
    this.tweens.add({ targets: flash, fillAlpha: { from: 0.55, to: 0 }, duration: 380, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    sfx.flip();
  }

  /** Zooms the real page by `factor` keeping the point (ax, ay) still; factor 0 resets to fit. */
  private zoomReal(factor: number, ax: number, ay: number): void {
    const r = this.real;
    if (!r || !this.zoom) return;
    const z = factor === 0 ? 1 : Phaser.Math.Clamp(r.z * factor, 1, MAX_ZOOM);
    if (z === r.z && factor !== 0) return;
    if (z === 1) {
      r.page.setPosition(r.home.x, r.home.y);
    } else {
      const k = z / r.z;
      r.page.setPosition(ax - (ax - r.page.x) * k, ay - (ay - r.page.y) * k);
    }
    r.z = z;
    r.page.setScale(z);
    // swap to a sharper copy of the photo as it grows (the full-size scan past 640 px)
    const key = realKey(this, r.p, FIT_H * z);
    if (r.img.texture.key !== key) {
      r.img.setTexture(key);
      r.img.setScale(FIT_H / r.img.height);
    }
    this.keepRealOnScreen();
  }

  private dragReal(ptr: Phaser.Input.Pointer): void {
    const r = this.real;
    if (!r?.drag || !ptr.isDown) return;
    r.page.setPosition(ptr.x - r.drag.x, ptr.y - r.drag.y);
    this.keepRealOnScreen();
  }

  /** Never lets the page slide fully off screen: a big page has to cover the middle, a small one stays inside. */
  private keepRealOnScreen(): void {
    const r = this.real;
    if (!r) return;
    const { width, height } = this.scale;
    const w = r.img.displayWidth * r.z, h = FIT_H * r.z;
    const clamp = (v: number, size: number, screen: number) =>
      size > screen ? Phaser.Math.Clamp(v, screen - size / 2, size / 2) : Phaser.Math.Clamp(v, size / 2, screen - size / 2);
    r.page.setPosition(clamp(r.page.x, w, width), clamp(r.page.y, h, height));
  }

  private closeZoom(): void {
    this.zoom?.destroy();
    this.zoom = null;
    this.real = null;
  }

  // ---- reset progress ----------------------------------------------------------------------
  /** A panel with what to reset; each choice needs a second click to confirm. Esc / click outside cancels. */
  private openReset(): void {
    const { width, height } = this.scale;
    const dim = this.add.rectangle(0, 0, width, height, 0x0b1626, 0.9).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.closeZoom());
    const pw = 560, ph = 330, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
    const parts: Phaser.GameObjects.GameObject[] = [
      dim,
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626).setOrigin(0).setStrokeStyle(3, 0xd23b3b),
      this.add.text(width / 2, y0 + 30, 'RESET PROGRESS', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ff9c7a' }).setOrigin(0.5),
      this.add.text(width / 2, y0 + 62, 'This cannot be undone. Click a choice, then click it again to confirm.', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' }).setOrigin(0.5),
    ];
    let armed: Phaser.GameObjects.Text | null = null;
    const choice = (y: number, label: string, detail: string, run: () => string) => {
      const b = this.add.text(width / 2, y, label, { fontFamily: FONT, fontSize: '18px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#1e3a66', padding: { x: 12, y: 6 }, fixedWidth: 440, align: 'center' })
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
      const d = this.add.text(width / 2, y + 22, detail, { fontFamily: FONT, fontSize: '14px', color: '#9fb3c8' }).setOrigin(0.5, 0);
      b.on('pointerdown', () => {
        if (armed !== b) {
          // first click: arm it (and disarm any other choice)
          if (armed) armed.setText(armed.getData('label')).setBackgroundColor('#1e3a66');
          armed = b;
          b.setText('Click again to confirm').setBackgroundColor('#9e2a2a');
          sfx.wrong();
          return;
        }
        this.doReset(run());
      });
      b.setData('label', label);
      parts.push(b, d);
    };
    choice(y0 + 110, 'Reset polaroids', 'All cards back to "?", and the high scores that unlocked them', () => { resetPolaroids(); return 'Polaroids reset'; });
    choice(y0 + 170, 'Reset quests', "Kiet's Lost & Found starts over (and any future quests)", () => { resetQuests(); return 'Quests reset'; });
    choice(y0 + 230, 'Reset both', 'Polaroids, high scores and quests: a fresh start', () => { resetPolaroids(); resetQuests(); return 'All progress reset'; });
    const cancel = this.add.text(width / 2, y0 + ph - 22, 'Cancel (Esc)', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e' })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    cancel.on('pointerdown', () => this.closeZoom());
    parts.push(cancel);
    this.zoom = this.add.container(0, 0, parts).setDepth(10);
  }

  /** Progress is wiped in storage: reload the campus so Kiet's hunt, the board and the HUD all start fresh. */
  private doReset(msg: string): void {
    sfx.sad();
    const hub = this.hub;
    hub.registry.set('hubReturnPoint', { x: hub.player.x, y: hub.player.y });
    hub.registry.set('hubToast', `${msg}.`);
    this.scene.stop();
    hub.scene.restart();
  }

  private close(): void {
    this.hub.closeBoard();
    this.scene.stop();
  }
}

/** "Common", or for a minigame card (a view) "Common (Lv 1)" / "Common, upgraded (Lv 2)". */
function tierLabel(p: Polaroid): string {
  const lv = cardLevel(p);
  const r = RARITIES[p.rarity].label;
  return lv === 1 ? `${r} (Lv 1)` : lv === 2 ? `${r}, upgraded (Lv 2)` : r;
}
