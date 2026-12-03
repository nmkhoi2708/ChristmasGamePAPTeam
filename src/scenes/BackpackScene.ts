import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { KIET_KEY, itemKey } from '../gfx/kiet';
import { sfx } from '../audio/sfx';
import { KIET_STORY } from '../story/kiet';
import { markCleared } from '../game/levels';
import { BACKPACKS, type Cell, normalise, rotate } from '../game/backpacks';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { openPackIfEarned } from './PackOpenScene';

const SOLVED_KEY = 'kiet-pack:solved';
const CELL = 46;
const BAG = { x: 236, y: 150 }; // top-left of the grid inside the backpack
const TRAY = { x: 560, y: 110, w: 380, h: 380 };
const COLORS = [0xd95763, 0x5b8fd6, 0x6abe30, 0xf2c14e, 0xa05bd6, 0xe08a3c, 0x3fb6a8, 0xd77bba, 0x8a8f99];
const ITEMS = ['earbuds', 'cane', 'ginger', 'mitten', 'card', 'bell', 'star', 'globe', 'cocoa', 'stocking'];

function loadSolved(): number {
  try {
    return Number(localStorage.getItem(SOLVED_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}
function saveSolved(n: number): void {
  try {
    localStorage.setItem(SOLVED_KEY, String(Math.max(n, loadSolved())));
  } catch {
    /* storage blocked */
  }
}

interface Piece {
  cells: Cell[];
  color: number;
  item: string;
  box: Phaser.GameObjects.Container;
  /** Grid cell of the shape's top-left when placed, null while in the tray / held. */
  at: { cx: number; cy: number } | null;
  home: { x: number; y: number };
}

/**
 * Kiet's level 2 (unlocked when Zeref brings him the team postcard): pack his things into his backpack so it
 * finally closes. Three bags, no timer. Drag a piece to move it, tap/click it (or press R while holding) to
 * rotate. Every bag is cut from a full solution in game/backpacks.ts, so each one always fits exactly.
 */
export class BackpackScene extends Phaser.Scene {
  private level = 0;
  private w = 0;
  private h = 0;
  private grid: (Piece | null)[][] = [];
  /** The current bag's pieces (read by tests). */
  pieces: Piece[] = [];
  private held: Piece | null = null;
  private grab = { dx: 0, dy: 0, sx: 0, sy: 0, moved: false };
  private layer!: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private bubble!: Phaser.GameObjects.Text;
  private done = false;

  constructor() {
    super(SCENES.backpack);
  }

  create(): void {
    this.drawRiverside();
    this.add.image(78, 470, KIET_KEY, 0).setOrigin(0.5, 1).setScale(3.2).setDepth(5);
    this.bubble = this.add.text(78, 330, '', {
      fontFamily: FONT, fontSize: '15px', color: '#0b1626', backgroundColor: '#ffffff', padding: { x: 8, y: 5 }, wordWrap: { width: 190 },
    }).setOrigin(0.15, 1).setDepth(50);
    this.title = this.add.text(20, 14, '', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' }).setDepth(60).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 40, 'Drag to move · Click or R to rotate · Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setDepth(60);
    this.add.text(TRAY.x + TRAY.w / 2, TRAY.y - 14, "KIET'S THINGS", { fontFamily: TITLE_FONT, fontSize: '8px', color: '#f2c14e' }).setOrigin(0.5, 1).setDepth(2);
    this.add.rectangle(TRAY.x, TRAY.y, TRAY.w, TRAY.h, 0x0b1626, 0.35).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.3).setDepth(1);

    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.drag(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.drop(p));
    const kb = this.input.keyboard!;
    kb.on('keydown-ESC', () => this.backToHub());
    kb.on('keydown-R', () => { if (this.held) this.spin(this.held, true); });

    this.startBag(Math.min(loadSolved(), BACKPACKS.length - 1));
  }

  private say(s: string): void {
    this.bubble.setText(s).setAlpha(1);
  }

  // ---- a bag -------------------------------------------------------------------------
  private startBag(i: number): void {
    this.level = i;
    this.done = false;
    this.layer?.destroy(true);
    this.layer = this.add.container(0, 0).setDepth(3);
    const def = BACKPACKS[i];
    this.h = def.rows.length;
    this.w = def.rows[0].length;
    this.grid = Array.from({ length: this.h }, () => Array<Piece | null>(this.w).fill(null));
    this.title.setText(`BAG ${i + 1}/${BACKPACKS.length}: ${def.name.toUpperCase()}`);
    this.say(i === 0 ? KIET_STORY.packStart : def.line);
    this.drawBag();

    // pieces from the solution, each turned a random way and laid out in the tray
    const ids = [...new Set(def.rows.join('').split(''))];
    const slots = this.traySlots(ids.length);
    this.pieces = ids.map((id, k) => {
      let cells: Cell[] = [];
      def.rows.forEach((row, y) => row.split('').forEach((c, x) => { if (c === id) cells.push({ x, y }); }));
      cells = normalise(cells);
      for (let r = Phaser.Math.Between(0, 3); r > 0; r--) cells = rotate(cells);
      const p: Piece = { cells, color: COLORS[k % COLORS.length], item: ITEMS[k % ITEMS.length], box: this.add.container(0, 0), at: null, home: slots[k] };
      this.layer.add(p.box);
      this.drawPiece(p);
      this.toHome(p, false);
      p.box.setInteractive(new Phaser.Geom.Rectangle(0, 0, 4 * CELL, 4 * CELL), (_a: unknown, x: number, y: number) => this.hit(p, x, y));
      p.box.on('pointerdown', (ptr: Phaser.Input.Pointer) => this.pick(p, ptr));
      return p;

    });
  }

  private traySlots(n: number): { x: number; y: number }[] {
    const cols = n <= 4 ? 2 : 3;
    const cw = TRAY.w / cols, rows = Math.ceil(n / cols), rh = TRAY.h / rows;
    return Array.from({ length: n }, (_, k) => ({ x: TRAY.x + cw * (k % cols) + cw / 2, y: TRAY.y + rh * Math.floor(k / cols) + rh / 2 }));
  }

  private drawBag(): void {
    const g = this.add.graphics();
    this.layer.add(g);
    const W = this.w * CELL, H = this.h * CELL;
    // the backpack: straps, body, flap
    g.fillStyle(0x3b2a20).fillRoundedRect(BAG.x - 26, BAG.y - 46, W + 52, H + 72, 18);
    g.fillStyle(0x6b4a2e).fillRoundedRect(BAG.x - 18, BAG.y - 38, W + 36, H + 56, 14);
    g.fillStyle(0x8a5f3a).fillRoundedRect(BAG.x + W / 2 - 40, BAG.y - 62, 80, 30, 10);
    g.fillStyle(0x3b2a20).fillRect(BAG.x + W / 2 - 30, BAG.y - 54, 60, 10);
    g.fillStyle(0x24170f, 0.85).fillRect(BAG.x, BAG.y, W, H);
    g.lineStyle(1, 0xffffff, 0.12);
    for (let x = 0; x <= this.w; x++) g.lineBetween(BAG.x + x * CELL, BAG.y, BAG.x + x * CELL, BAG.y + H);
    for (let y = 0; y <= this.h; y++) g.lineBetween(BAG.x, BAG.y + y * CELL, BAG.x + W, BAG.y + y * CELL);
  }

  private drawPiece(p: Piece): void {
    p.box.removeAll(true);
    const set = new Set(p.cells.map((c) => `${c.x},${c.y}`));
    const g = this.add.graphics();
    for (const c of p.cells) {
      const x = c.x * CELL, y = c.y * CELL;
      g.fillStyle(p.color).fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
      g.fillStyle(0xffffff, 0.22).fillRect(x + 3, y + 3, CELL - 6, 5);
      g.fillStyle(0x000000, 0.18).fillRect(x + 3, y + CELL - 8, CELL - 6, 5);
      // join neighbouring cells so the piece reads as one thing
      if (set.has(`${c.x + 1},${c.y}`)) g.fillStyle(p.color).fillRect(x + CELL - 3, y + 8, 6, CELL - 16);
      if (set.has(`${c.x},${c.y + 1}`)) g.fillStyle(p.color).fillRect(x + 8, y + CELL - 3, CELL - 16, 6);
    }
    g.lineStyle(2, 0x0b1626, 0.9);
    for (const c of p.cells) {
      const x = c.x * CELL, y = c.y * CELL;
      if (!set.has(`${c.x},${c.y - 1}`)) g.lineBetween(x, y, x + CELL, y);
      if (!set.has(`${c.x},${c.y + 1}`)) g.lineBetween(x, y + CELL, x + CELL, y + CELL);
      if (!set.has(`${c.x - 1},${c.y}`)) g.lineBetween(x, y, x, y + CELL);
      if (!set.has(`${c.x + 1},${c.y}`)) g.lineBetween(x + CELL, y, x + CELL, y + CELL);
    }
    const first = p.cells[0];
    const icon = this.add.image(first.x * CELL + CELL / 2, first.y * CELL + CELL / 2, itemKey(p.item)).setScale(2.6);
    p.box.add([g, icon]);
  }

  private size(p: Piece) {
    return { w: Math.max(...p.cells.map((c) => c.x)) + 1, h: Math.max(...p.cells.map((c) => c.y)) + 1 };
  }

  private hit(p: Piece, x: number, y: number): boolean {
    return p.cells.some((c) => x >= c.x * CELL && x < (c.x + 1) * CELL && y >= c.y * CELL && y < (c.y + 1) * CELL);
  }

  private toHome(p: Piece, animate = true): void {
    const s = this.size(p);
    p.box.setScale(0.8);
    const tx = p.home.x - (s.w * CELL * 0.8) / 2, ty = p.home.y - (s.h * CELL * 0.8) / 2;
    if (animate) this.tweens.add({ targets: p.box, x: tx, y: ty, duration: 160, ease: 'Quad.easeOut' });
    else p.box.setPosition(tx, ty);
  }

  // ---- drag, drop, rotate ---------------------------------------------------------------
  private pick(p: Piece, ptr: Phaser.Input.Pointer): void {
    if (this.done || this.held) return;
    if (p.at) this.lift(p);
    this.held = p;
    p.box.setScale(1);
    const s = this.size(p);
    // keep the piece under the pointer at the same relative spot
    const lx = Phaser.Math.Clamp(ptr.x - p.box.x, 0, s.w * CELL - 1), ly = Phaser.Math.Clamp(ptr.y - p.box.y, 0, s.h * CELL - 1);
    this.grab = { dx: lx, dy: ly, sx: ptr.x, sy: ptr.y, moved: false };
    p.box.setPosition(ptr.x - lx, ptr.y - ly);
    this.layer.bringToTop(p.box);
    sfx.tick();
  }

  private drag(ptr: Phaser.Input.Pointer): void {
    const p = this.held;
    if (!p) return;
    if (Math.hypot(ptr.x - this.grab.sx, ptr.y - this.grab.sy) > 6) this.grab.moved = true;
    p.box.setPosition(ptr.x - this.grab.dx, ptr.y - this.grab.dy);
  }

  private drop(ptr: Phaser.Input.Pointer): void {
    const p = this.held;
    if (!p) return;
    this.held = null;
    if (!this.grab.moved) {
      // a tap: rotate in place (in the tray, or back where it was if it fits)
      this.spin(p, false);
      this.place(p, ptr) || this.toHome(p);
      return;
    }
    if (!this.place(p, ptr)) { this.toHome(p); sfx.wrong(); }
  }

  /** Snap to the grid where the piece is, if every cell is free. */
  private place(p: Piece, _ptr: Phaser.Input.Pointer): boolean {
    const cx = Math.round((p.box.x - BAG.x) / CELL), cy = Math.round((p.box.y - BAG.y) / CELL);
    const fits = p.cells.every((c) => {
      const x = cx + c.x, y = cy + c.y;
      return x >= 0 && y >= 0 && x < this.w && y < this.h && !this.grid[y][x];
    });
    if (!fits) return false;
    p.at = { cx, cy };
    for (const c of p.cells) this.grid[cy + c.y][cx + c.x] = p;
    p.box.setScale(1).setPosition(BAG.x + cx * CELL, BAG.y + cy * CELL);
    sfx.good();
    this.checkDone();
    return true;
  }

  private lift(p: Piece): void {
    if (!p.at) return;
    for (const c of p.cells) this.grid[p.at.cy + c.y][p.at.cx + c.x] = null;
    p.at = null;
  }

  private spin(p: Piece, held: boolean): void {
    p.cells = rotate(p.cells);
    this.drawPiece(p);
    sfx.tick();
    if (held) {
      const s = this.size(p);
      this.grab.dx = Math.min(this.grab.dx, s.w * CELL - 4);
      this.grab.dy = Math.min(this.grab.dy, s.h * CELL - 4);
    }
  }

  private checkDone(): void {
    if (this.grid.some((row) => row.some((c) => !c))) return;
    this.done = true;
    saveSolved(this.level + 1);
    sfx.fanfare();
    const { width, height } = this.scale;
    const last = this.level === BACKPACKS.length - 1;
    const banner = this.add.text(width / 2, 70, last ? 'ALL PACKED!' : 'IT CLOSES!', { fontFamily: TITLE_FONT, fontSize: '32px', color: '#f2c14e' })
      .setOrigin(0.5).setDepth(100).setShadow(4, 4, C.night, 0, true, true);
    this.say(last ? KIET_STORY.packDone : BACKPACKS[this.level].doneLine);
    if (!last) {
      this.add.text(width / 2, height - 24, 'Enter: next bag · Esc: back to campus', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', fontStyle: 'bold' })
        .setOrigin(0.5).setDepth(100).setData('tmp', true);
      this.input.keyboard!.once('keydown-ENTER', () => {
        banner.destroy();
        this.children.list.filter((o) => o.getData?.('tmp')).forEach((o) => o.destroy());
        this.startBag(this.level + 1);
      });
      return;
    }
    // every bag packed: Kiet's level 2 is cleared (game/levels.ts), which can unlock his polaroid
    markCleared('kiet-hunt', 2);
    openPackIfEarned(this, () => {
      this.add.text(width / 2, height - 24, 'Enter: back to campus', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5).setDepth(100);
      this.input.keyboard!.once('keydown-ENTER', () => this.backToHub());
    }, 1200);
  }

  private drawRiverside(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics();
    g.fillGradientStyle(0x0b1626, 0x0b1626, 0x1e3a66, 0x1e3a66).fillRect(0, 0, width, height * 0.55);
    g.fillStyle(0x2a5d9e).fillRect(0, height * 0.55, width, 60);
    g.fillStyle(0x4f86c6, 0.5);
    for (let i = 0; i < 18; i++) g.fillRect((i * 97) % width, height * 0.55 + 10 + (i % 4) * 12, 30, 2);
    g.fillStyle(0xe8f1fb).fillRect(0, height * 0.55 + 60, width, height);
    g.fillStyle(0xffffff);
    for (let i = 0; i < 40; i++) g.fillRect((i * 151) % width, (i * 37) % (height * 0.5), 2, 2);
  }

  private backToHub(): void {
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }
}
