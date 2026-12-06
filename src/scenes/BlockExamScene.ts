import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { BACH_KEY, BACH_PORTRAIT } from '../gfx/bach';
import { BACH_STORY } from '../story/bach';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture } from '../gfx/pixels';
import {
  BLOCKS, BLOCK_NAMES, BLUEPRINTS, GRADES, GRID, buildScore, cellOf, emptyBuild, gradeOf, mark,
  type Block, type Blueprint, type Build, type Marking,
} from '../game/blueprints';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'block-exam';
const BUILD_MS = 45_000;
const MEMO_MS = 8_000;

// Layout (screen px)
const GROUND = 300;
const CELL = 32;
const BOARD = { x: 300, y: 118 }; // top-left of the 10 x 10 build grid
const BOARD_W = CELL * GRID;
const BACH = { x: 160, y: 430, scale: 3.5 };
const CARD = { x: 650, y: 96, w: 280, h: 296 };
const MINI = 20; // blueprint cell size on the card
const MINI_X = CARD.x + (CARD.w - MINI * GRID) / 2, MINI_Y = CARD.y + 74;
const PALETTE_Y = 492;

/** Flat colours for each block (blueprint card, palette swatch borders). */
const FLAT: Record<Block, number> = { S: 0xf4f8ff, I: 0x8fd6f5, P: 0x2f9a52, W: 0x8a5a3b, R: 0xe23b3b, G: 0xf2c14e };

interface Result { name: string; marking: Marking; grade: number; points: number; timeBonus: number; perfect: number }

/** Block Exam: rebuild Bach's blueprint block by block. 3 builds, the last one closed-book. */
export class BlockExamScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private get buildMs() { return this.lv2 ? 35_000 : BUILD_MS; }
  private phase: 'intro' | 'build' | 'marking' | 'over' = 'intro';
  private q = 0;
  private bp!: Blueprint;
  private build: Build = emptyBuild();
  private cells: (Phaser.GameObjects.Image | null)[][] = [];
  private selected: Block | 'erase' = 'S';
  private painting: Block | 'erase' | null = null;
  /** Last cell painted in this drag, so a fast swipe fills every cell between two mouse events. */
  private lastCell: { x: number; y: number } | null = null;
  private buildStart = 0;
  private lastSecond = 0;
  private warned = false;
  private memoUntil = 0;
  private flipped = false;
  private score = 0;
  private results: Result[] = [];
  private overlay: Phaser.GameObjects.GameObject[] = [];

  private bach!: Phaser.GameObjects.Sprite;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private card!: Phaser.GameObjects.Container;
  private cardFront!: Phaser.GameObjects.Container;
  private cardBack!: Phaser.GameObjects.Container;
  private cardTitle!: Phaser.GameObjects.Text;
  private memoText!: Phaser.GameObjects.Text;
  private miniGfx!: Phaser.GameObjects.Graphics;
  private swatches: { key: Block | 'erase'; frame: Phaser.GameObjects.Rectangle }[] = [];
  private handIn!: Phaser.GameObjects.Container;
  private hover!: Phaser.GameObjects.Rectangle;
  private scoreText!: Phaser.GameObjects.Text;
  private qText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;

  constructor() {
    super(SCENES.blockExam);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'intro';
    this.q = 0;
    this.score = 0;
    this.results = [];
    this.overlay = [];
    this.swatches = [];
    this.selected = 'S';
    this.painting = null;
    this.cells = Array.from({ length: GRID }, () => Array<Phaser.GameObjects.Image | null>(GRID).fill(null));
    makeTextures(this);

    const { width } = this.scale;
    this.drawBackdrop();
    this.drawBoard();

    // Bach, standing beside the plot
    this.add.image(BACH.x, BACH.y - 2, 'shadow').setScale(BACH.scale * 0.9).setDepth(20);
    this.bach = this.add.sprite(BACH.x, BACH.y, BACH_KEY, 0).setOrigin(0.5, 1).setScale(BACH.scale).setDepth(21);
    this.tweens.add({ targets: this.bach, scaleY: BACH.scale * 1.02, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-20, 24, 0, 0, 16, 0, 4, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '17px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 230 } }).setOrigin(0.5);
    this.bubble = this.add.container(BACH.x + 30, BACH.y - 32 * BACH.scale - 46, [bubbleBg, tail, this.bubbleText]).setDepth(900).setAlpha(0);

    this.drawCard();
    this.drawPalette();

    // HUD: question on the left, time bar in the middle, score on the right
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.qText = this.add.text(20, 16, '', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 42, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setDepth(1000).setShadow(1, 1, C.night, 0, true, true);
    this.add.rectangle(width / 2, 14, 300, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.timeBar = this.add.rectangle(width / 2 - 146, 18, 292, 14, 0x2ecc71).setOrigin(0, 0).setDepth(1001);
    this.timeText = this.add.text(width / 2 + 162, 18, String(this.buildMs / 1000), hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 14, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(1000).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 46, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px', color: '#ffffff' }).setOrigin(1, 0).setDepth(1000).setShadow(1, 1, C.night, 0, true, true);

    // input
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.pointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.pointerMove(p));
    this.input.on('pointerup', () => { this.painting = null; this.lastCell = null; });
    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => {
      const n = '123456'.indexOf(e.key);
      if (n >= 0) this.select(BLOCKS[n]);
      else if (e.key === '0' || e.key.toLowerCase() === 'e') this.select('erase');
    });
    kb.on('keydown-ENTER', () => { if (this.phase === 'build') this.submit(); });
    kb.on('keydown-ESC', () => this.backToHub());

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.time.delayedCall(400, () => this.startBuild(0));
  }

  // ---- flow ----------------------------------------------------------------------------
  private startBuild(q: number): void {
    const { height } = this.scale;
    this.q = q;
    this.bp = this.lv2 ? { ...BLUEPRINTS[q], closedBook: true } : BLUEPRINTS[q];
    this.build = emptyBuild();
    this.warned = false;
    this.lastSecond = 0;
    this.flipped = false;
    for (const o of this.overlay) o.destroy();
    this.overlay = [];
    this.qText.setText(`Q${q + 1}/${BLUEPRINTS.length}`);
    this.showBlueprint();
    this.cardBack.setVisible(false);
    this.cardFront.setVisible(true);
    this.card.setScale(1);
    this.say(BACH_STORY.builds[q] ?? '', 2000);
    this.bach.setFrame(1);
    this.time.delayedCall(1200, () => this.bach.setFrame(0));

    const banner = this.add.text(BOARD.x + BOARD_W / 2, height / 2 - 40, `Q${q + 1}: ${this.bp.name.toUpperCase()}`, { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true).setScale(1.5);
    sfx.countdown(false);
    this.tweens.add({ targets: banner, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: banner, alpha: 0, delay: 900, duration: 250, onComplete: () => banner.destroy() });
    this.time.delayedCall(1000, () => {
      sfx.countdown(true);
      this.phase = 'build';
      this.buildStart = this.time.now;
      this.memoUntil = this.bp.closedBook ? this.time.now + (this.lv2 ? 6_000 : MEMO_MS) : 0;
      this.handIn.setAlpha(1);
    });
  }

  update(): void {
    if (this.phase !== 'build') return;
    const left = Math.max(0, this.buildMs - (this.time.now - this.buildStart));
    this.timeText.setText(String(Math.ceil(left / 1000)));
    this.timeBar.setSize(292 * (left / this.buildMs), 14);
    this.timeBar.setFillStyle(left < 10_000 ? 0xd23b3b : left < 20_000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 5 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left < 10_000 && !this.warned) { this.warned = true; this.say(BACH_STORY.lastSeconds, 1400); }

    if (this.memoUntil) {
      const m = this.memoUntil - this.time.now;
      if (m > 0) this.memoText.setText(`MEMORISE ${Math.ceil(m / 1000)}`).setVisible(true);
      else if (!this.flipped) this.flipCard(true);
    }
    if (left <= 0) this.submit();
  }

  private submit(): void {
    if (this.phase !== 'build') return;
    this.phase = 'marking';
    this.painting = null;
    this.hover.setVisible(false);
    this.handIn.setAlpha(0.4);
    const secondsLeft = Math.max(0, (this.buildMs - (this.time.now - this.buildStart)) / 1000);
    const m = mark(this.bp, this.build);
    const grade = gradeOf(m.accuracy);
    const s = buildScore(m, secondsLeft);
    this.results.push({ name: this.bp.name, marking: m, grade, ...s });
    if (this.flipped) this.flipCard(false);
    this.memoText.setVisible(false);

    // mark the board cell by cell, sweeping top to bottom
    let delay = 0;
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const want = cellOf(this.bp, x, y), got = this.build[y][x];
        if (!want && !got) continue;
        const cx = BOARD.x + x * CELL + CELL / 2, cy = BOARD.y + y * CELL + CELL / 2;
        // [object, alpha it fades in to]: a tick on right blocks, a cross on wrong ones, a red ghost where one is missing
        const o: [Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle, number][] =
          want && got === want ? [[this.add.image(cx + 8, cy + 8, 'tick').setScale(2), 1]]
            : got ? [[this.add.image(cx, cy, 'cross').setScale(2), 1]]
              : [[this.add.image(cx, cy, `block-${want}`).setScale(2), 0.4], [this.add.rectangle(cx, cy, CELL - 4, CELL - 4).setStrokeStyle(2, 0xd23b3b), 1]];
        for (const [g, alpha] of o) {
          g.setDepth(40).setAlpha(0);
          this.tweens.add({ targets: g, alpha, delay, duration: 80 });
          this.overlay.push(g);
        }
      }
      delay += 45;
    }

    this.time.delayedCall(delay + 150, () => {
      sfx.stamp(grade);
      this.addScore(s.points);
      // the grade stamp on the blueprint
      const color = grade >= 4 ? 0x2f9a52 : grade >= 2 ? 0xd98a1e : 0xd23b3b;
      const cx = CARD.x + CARD.w - 58, cy = CARD.y + CARD.h - 60;
      const ring = this.add.circle(0, 0, 40).setStrokeStyle(5, color);
      const txt = this.add.text(0, 0, GRADES[grade], { fontFamily: TITLE_FONT, fontSize: GRADES[grade].length > 1 ? '24px' : '32px', color: Phaser.Display.Color.IntegerToColor(color).rgba }).setOrigin(0.5);
      const pct = this.add.text(0, 52, `${m.accuracy}%`, { fontFamily: TITLE_FONT, fontSize: '8px', color: Phaser.Display.Color.IntegerToColor(color).rgba }).setOrigin(0.5);
      const stamp = this.add.container(cx, cy, [ring, txt, pct]).setDepth(960).setAngle(-14).setScale(3).setAlpha(0);
      this.overlay.push(stamp);
      this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 160, ease: 'Quad.easeIn', onComplete: () => this.cameras.main.shake(90, 0.004) });
      const parts = [`+${s.points}`];
      if (s.perfect) parts.push('PERFECT +500');
      if (s.timeBonus) parts.push(`EARLY +${s.timeBonus}`);
      this.floatText(BOARD.x + BOARD_W / 2, BOARD.y + BOARD_W / 2, parts.join('\n'), grade >= 4 ? '#f2c14e' : '#ffffff');
      this.say(Phaser.Utils.Array.GetRandom(BACH_STORY.graded[GRADES[grade]]), 1800);
      this.bach.setFrame(grade >= 4 ? 2 : 1);
      this.time.delayedCall(1400, () => this.bach.setFrame(0));
      this.time.delayedCall(2400, () => {
        if (this.phase === 'over') return;
        if (this.q + 1 < BLUEPRINTS.length) { this.clearBoard(); this.time.delayedCall(450, () => this.startBuild(this.q + 1)); }
        else this.finish();
      });
    });
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    const { width, height } = this.scale;
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...BACH_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    sfx.fanfare();
    const pw = 640, ph = 340, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
    this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(1200);
    this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(1201);
    const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(1202);
    txt(x0 + 24, y0 + 24, 'EXAM RESULTS', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
    this.results.forEach((r, i) => {
      const y = y0 + 66 + i * 26;
      txt(x0 + 24, y, `Q${i + 1} ${r.name}`, 18, '#dbe9f7', false);
      txt(x0 + 220, y, GRADES[r.grade], 18, r.grade >= 4 ? '#9be37a' : r.grade >= 2 ? '#f2c14e' : '#ff8f7a');
      txt(x0 + 270, y, `${r.marking.accuracy}%   +${r.points}`, 18, '#dbe9f7', false);
    });
    txt(x0 + 24, y0 + 150, `Score: ${this.score}`, 24);
    txt(x0 + 24, y0 + 184, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
    txt(x0 + 24, y0 + 212, `Rank: ${rank.title}`, 22, '#9be37a');
    this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(1202);
    this.add.image(x0 + pw - 148, y0 + 26, BACH_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(1203);
    txt(x0 + 24, y0 + 252, `${BACH_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
    txt(x0 + 24, y0 + ph - 36, 'Enter: back to campus     R: retake', 16, '#f2c14e');
    openPackIfEarned(this, () => {
      const kb = this.input.keyboard!;
      kb.once('keydown-ENTER', () => this.backToHub());
      kb.once('keydown-R', () => this.scene.restart());
    });
  }

  private backToHub(): void {
    this.phase = 'over';
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }

  // ---- building ------------------------------------------------------------------------
  private cellAt(px: number, py: number): { x: number; y: number } | null {
    const x = Math.floor((px - BOARD.x) / CELL), y = Math.floor((py - BOARD.y) / CELL);
    return x >= 0 && y >= 0 && x < GRID && y < GRID ? { x, y } : null;
  }

  private pointerDown(p: Phaser.Input.Pointer): void {
    sfx.unlock();
    if (this.phase !== 'build') return;
    const c = this.cellAt(p.x, p.y);
    if (!c) return;
    this.painting = p.rightButtonDown() ? 'erase' : this.selected;
    this.lastCell = c;
    this.paint(c.x, c.y);
  }

  private pointerMove(p: Phaser.Input.Pointer): void {
    const c = this.phase === 'build' ? this.cellAt(p.x, p.y) : null;
    this.hover.setVisible(!!c);
    if (!c) return;
    this.hover.setPosition(BOARD.x + c.x * CELL, BOARD.y + c.y * CELL);
    if (this.painting && p.isDown) this.paintLine(this.lastCell ?? c, c);
  }

  /** Paint every cell on the line from a to b (Bresenham), then remember b. */
  private paintLine(a: { x: number; y: number }, b: { x: number; y: number }): void {
    let { x, y } = a;
    const dx = Math.abs(b.x - x), dy = -Math.abs(b.y - y), sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.paint(x, y);
      if (x === b.x && y === b.y) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
    this.lastCell = b;
  }

  private paint(x: number, y: number): void {
    const what = this.painting!;
    const cur = this.build[y][x];
    if (what === 'erase') {
      if (!cur) return;
      this.build[y][x] = null;
      const img = this.cells[y][x]!;
      this.cells[y][x] = null;
      this.tweens.add({ targets: img, scale: 0, alpha: 0, duration: 100, onComplete: () => img.destroy() });
      sfx.blockErase();
      return;
    }
    if (cur === what) return;
    this.cells[y][x]?.destroy();
    this.build[y][x] = what;
    const img = this.add.image(BOARD.x + x * CELL + CELL / 2, BOARD.y + y * CELL + CELL / 2, `block-${what}`).setDepth(30 + y * 0.01).setScale(0);
    this.cells[y][x] = img;
    this.tweens.add({ targets: img, scale: 2, duration: 90, ease: 'Back.easeOut' });
    sfx.blockPlace(BLOCKS.indexOf(what));
  }

  private clearBoard(): void {
    for (const o of this.overlay) o.destroy();
    this.overlay = [];
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      const img = this.cells[y][x];
      if (!img) continue;
      this.cells[y][x] = null;
      // blocks tumble off the plot
      this.tweens.add({ targets: img, y: img.y + 60, angle: Phaser.Math.Between(-60, 60), alpha: 0, delay: (GRID - y) * 20, duration: 300, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
    }
    sfx.blockErase();
  }

  private select(b: Block | 'erase'): void {
    this.selected = b;
    for (const s of this.swatches) {
      const on = s.key === b;
      s.frame.setStrokeStyle(on ? 4 : 2, on ? 0xf2c14e : 0xffffff, on ? 1 : 0.6);
      this.tweens.add({ targets: s.frame.parentContainer, y: PALETTE_Y - (on ? 6 : 0), duration: 80 });
    }
  }

  private addScore(n: number): void {
    this.score += n;
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.25);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 140 });
  }

  // ---- blueprint card ------------------------------------------------------------------
  private drawCard(): void {
    const cx = CARD.x + CARD.w / 2, cy = CARD.y + CARD.h / 2;
    // the card is a container centred on itself so it can flip around its middle
    const bg = this.add.rectangle(0, 0, CARD.w, CARD.h, 0x2a5d9e).setStrokeStyle(4, 0xffffff);
    const inner = this.add.rectangle(0, 0, CARD.w - 14, CARD.h - 14).setStrokeStyle(1, 0xffffff, 0.5);
    const head = this.add.text(0, -CARD.h / 2 + 18, 'BLUEPRINT', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5, 0);
    this.cardTitle = this.add.text(0, -CARD.h / 2 + 44, '', { fontFamily: FONT, fontSize: '18px', color: '#dbe9f7', fontStyle: 'bold' }).setOrigin(0.5, 0);
    this.miniGfx = this.add.graphics();
    this.memoText = this.add.text(0, CARD.h / 2 - 22, '', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#f2c14e' }).setOrigin(0.5).setVisible(false);
    this.cardFront = this.add.container(0, 0, [bg, inner, head, this.cardTitle, this.miniGfx, this.memoText]);

    const bgB = this.add.rectangle(0, 0, CARD.w, CARD.h, 0x1d3f6e).setStrokeStyle(4, 0xffffff);
    const pattern = this.add.graphics();
    pattern.lineStyle(1, 0xffffff, 0.12);
    for (let i = -CARD.h; i < CARD.w; i += 16) pattern.lineBetween(-CARD.w / 2 + i, -CARD.h / 2, -CARD.w / 2 + i + CARD.h, CARD.h / 2);
    const q = this.add.text(0, -16, '?', { fontFamily: TITLE_FONT, fontSize: '64px', color: '#ffffff' }).setOrigin(0.5);
    const cb = this.add.text(0, 50, 'CLOSED BOOK', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5);
    const hint = this.add.text(0, 80, 'build it from memory', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' }).setOrigin(0.5);
    this.cardBack = this.add.container(0, 0, [bgB, pattern, q, cb, hint]).setVisible(false);

    this.card = this.add.container(cx, cy, [this.cardFront, this.cardBack]).setDepth(50);

    // the hand-in button under the card
    const btn = this.add.rectangle(0, 0, 220, 46, 0xd23b3b).setStrokeStyle(3, 0xffffff);
    const label = this.add.text(0, -2, 'HAND IN', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
    const sub = this.add.text(0, 30, 'Enter', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0.5).setShadow(1, 1, C.night, 0, true, true);
    this.handIn = this.add.container(cx, CARD.y + CARD.h + 40, [btn, label, sub]).setDepth(50).setAlpha(0.4);
    btn.setInteractive({ useHandCursor: true }).on('pointerdown', () => { if (this.phase === 'build') this.submit(); });
  }

  /** Paints the current blueprint (flat colours on blueprint-blue graph paper). */
  private showBlueprint(): void {
    this.cardTitle.setText(`Q${this.q + 1}: ${this.bp.name}${this.bp.closedBook ? ' (closed book)' : ''}`);
    const g = this.miniGfx.clear();
    const ox = MINI_X - (CARD.x + CARD.w / 2), oy = MINI_Y - (CARD.y + CARD.h / 2);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      const b = cellOf(this.bp, x, y);
      if (!b) continue;
      g.fillStyle(FLAT[b]).fillRect(ox + x * MINI, oy + y * MINI, MINI, MINI);
      g.fillStyle(0x000000, 0.18).fillRect(ox + x * MINI, oy + y * MINI + MINI - 3, MINI, 3);
    }
    g.lineStyle(1, 0xffffff, 0.35);
    for (let i = 0; i <= GRID; i++) {
      if (i % 5 === 0) g.lineStyle(2, 0xffffff, 0.7); else g.lineStyle(1, 0xffffff, 0.3);
      g.lineBetween(ox + i * MINI, oy, ox + i * MINI, oy + GRID * MINI);
      g.lineBetween(ox, oy + i * MINI, ox + GRID * MINI, oy + i * MINI);
    }
  }

  /** Flip the card face down (closed book) or back face up (marking). */
  private flipCard(down: boolean): void {
    this.flipped = down;
    sfx.flip();
    if (down) this.say(BACH_STORY.memorised, 1800);
    this.memoText.setVisible(false);
    this.tweens.add({
      targets: this.card, scaleX: 0, duration: 140, ease: 'Quad.easeIn',
      onComplete: () => {
        this.cardFront.setVisible(!down);
        this.cardBack.setVisible(down);
        this.tweens.add({ targets: this.card, scaleX: 1, duration: 140, ease: 'Quad.easeOut' });
      },
    });
  }

  // ---- palette -------------------------------------------------------------------------
  private drawPalette(): void {
    const keys: (Block | 'erase')[] = [...BLOCKS, 'erase'];
    const gap = 62, x0 = BOARD.x + BOARD_W / 2 - gap * (keys.length - 1) / 2;
    this.add.rectangle(BOARD.x + BOARD_W / 2, PALETTE_Y + 4, gap * keys.length + 16, 76, 0x0b1626, 0.6).setDepth(60);
    keys.forEach((k, i) => {
      const frame = this.add.rectangle(0, 0, 48, 48, 0x0b1626, 0.5).setStrokeStyle(2, 0xffffff, 0.6);
      const icon = k === 'erase' ? this.add.image(0, 0, 'eraser').setScale(2) : this.add.image(0, 0, `block-${k}`).setScale(2.5);
      const key = this.add.text(-20, -22, k === 'erase' ? '0' : String(i + 1), { fontFamily: TITLE_FONT, fontSize: '8px', color: '#ffffff' }).setShadow(1, 1, C.night, 0, true, true);
      const name = this.add.text(0, 32, k === 'erase' ? 'Erase' : BLOCK_NAMES[k], { fontFamily: FONT, fontSize: '13px', color: '#ffffff' }).setOrigin(0.5);
      this.add.container(x0 + i * gap, PALETTE_Y, [frame, icon, key, name]).setDepth(61);
      frame.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.select(k));
      this.swatches.push({ key: k, frame });
    });
    this.select('S');
  }

  // ---- feedback ------------------------------------------------------------------------
  private floatText(x: number, y: number, s: string, color: string): void {
    const t = this.add.text(x, y, s, { fontFamily: TITLE_FONT, fontSize: '16px', color, align: 'center', lineSpacing: 8 }).setOrigin(0.5).setDepth(980).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, delay: 600, duration: 900, onComplete: () => t.destroy() });
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(80, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** A snowy afternoon in front of the F Building: arched windows, rosettes, the big F over the door. */
  private drawBackdrop(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    [0x8fc1e8, 0x9ccbec, 0xaad3ef, 0xb8dbf2, 0xc6e3f5, 0xd4eaf7].forEach((c, i) => g.fillStyle(c).fillRect(0, i * 22, width, 22));
    g.fillStyle(0xd4eaf7).fillRect(0, 132, width, GROUND - 132);

    // the facade: cream stone, two rows of arched windows, round rosettes along the top
    const fx = 0, fw = width, top = 70;
    g.fillStyle(0xf1ece2).fillRect(fx, top, fw, GROUND - top);
    g.fillStyle(0xd9d0c1).fillRect(fx, top, fw, 8); // cornice
    g.fillStyle(0xf3f6fb).fillRect(fx, top - 6, fw, 6); // snow on the roof edge
    g.fillStyle(0xd3cbbd).fillRect(fx, GROUND - 14, fw, 14); // plinth
    const win = (x: number, y: number, w: number, h: number) => {
      g.fillStyle(0xb3a896).fillRect(x - 2, y + 6, w + 4, h - 4);
      g.fillStyle(0x3e4f69).fillRect(x, y + 8, w, h - 8);
      g.fillCircle(x + w / 2, y + 8, w / 2);
      g.fillStyle(0x8fb2d4).fillRect(x + 3, y + 10, 3, h - 14);
      g.fillStyle(0xf3f6fb).fillRect(x - 3, y + h - 2, w + 6, 3); // snowy sill
    };
    for (let x = 18; x < width; x += 56) {
      if (Math.abs(x + 12 - BACH.x) < 76) continue;
      g.fillStyle(0xe3dccd).fillCircle(x + 12, top + 24, 9);
      g.fillStyle(0xb3a896).fillCircle(x + 12, top + 24, 5);
      win(x, top + 42, 24, 64);
      win(x, top + 132, 24, 64);
    }
    // the main entrance with the big F above it, right behind Bach
    const dx = BACH.x;
    g.fillStyle(0xe3dccd).fillRect(dx - 64, top + 14, 128, GROUND - top - 14);
    g.fillStyle(0x6fa3d6).fillRect(dx - 44, GROUND - 120, 88, 106);
    g.fillCircle(dx, GROUND - 120, 44);
    g.fillStyle(0x4b7fb5).fillRect(dx - 2, GROUND - 160, 4, 146);
    g.fillStyle(0x4b7fb5).fillRect(dx - 44, GROUND - 90, 88, 3);
    this.add.text(dx, top + 46, 'F', { fontFamily: TITLE_FONT, fontSize: '40px', color: '#8f2a2a' }).setOrigin(0.5).setDepth(1);
    // garland with lights over the door
    for (let i = 0; i <= 12; i++) {
      const x = dx - 72 + i * 12, y = top + 82 + Math.sin((i / 12) * Math.PI) * 10;
      g.fillStyle(0x1f6b3a).fillCircle(x, y, 6);
      g.fillStyle([0xd23b3b, 0xf2c14e, 0x4fbf6b, 0x5ab3e8][i % 4]).fillCircle(x, y + 5, 2.5);
    }

    // snowy ground
    g.fillStyle(0xe8f1fb).fillRect(0, GROUND, width, height - GROUND);
    g.fillStyle(0xd1e0f0);
    const rnd = new Phaser.Math.RandomDataGenerator(['block-exam']);
    for (let i = 0; i < 30; i++) g.fillRect(rnd.between(0, width) & ~3, rnd.between(GROUND + 8, height - 8) & ~3, rnd.between(2, 6) * 4, 4);
    // two little pines either side
    for (const px of [44, width - 30]) {
      g.fillStyle(0x6b4329).fillRect(px - 4, GROUND - 10, 8, 14);
      g.fillStyle(0x1f6b3a).fillTriangle(px - 26, GROUND - 6, px + 26, GROUND - 6, px, GROUND - 70);
      g.fillStyle(0x2f8f4e).fillTriangle(px - 20, GROUND - 34, px + 20, GROUND - 34, px, GROUND - 90);
      g.fillStyle(0xf3f6fb).fillTriangle(px - 8, GROUND - 74, px + 8, GROUND - 74, px, GROUND - 90);
    }

    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 20, max: 45 }, speedX: { min: -10, max: 10 },
      scale: { min: 1, max: 2.5 }, alpha: { min: 0.5, max: 0.9 }, frequency: 160,
    }).setDepth(45);
  }

  /** The build plot: packed snow with a grid, thicker lines every 5 cells (same as the blueprint). */
  private drawBoard(): void {
    const g = this.add.graphics().setDepth(10);
    g.fillStyle(0x0b1626, 0.25).fillRect(BOARD.x - 6, BOARD.y - 2, BOARD_W + 16, BOARD_W + 12);
    g.fillStyle(0xc9d9ec).fillRect(BOARD.x - 8, BOARD.y - 8, BOARD_W + 16, BOARD_W + 16);
    g.fillStyle(0xdde8f5).fillRect(BOARD.x, BOARD.y, BOARD_W, BOARD_W);
    for (let i = 0; i <= GRID; i++) {
      if (i % 5 === 0) g.lineStyle(2, 0x7f9cc0, 0.9); else g.lineStyle(1, 0x9db4d2, 0.7);
      g.lineBetween(BOARD.x + i * CELL, BOARD.y, BOARD.x + i * CELL, BOARD.y + BOARD_W);
      g.lineBetween(BOARD.x, BOARD.y + i * CELL, BOARD.x + BOARD_W, BOARD.y + i * CELL);
    }
    this.hover = this.add.rectangle(0, 0, CELL, CELL).setOrigin(0).setStrokeStyle(2, 0xf2c14e).setDepth(35).setVisible(false);
  }
}

/** 16 x 16 block tiles (shown at 2x), plus the tick, cross and eraser icons. */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('block-S')) return;
  const tile = (key: string, base: string, light: string, dark: string, detail?: (c: CanvasRenderingContext2D) => void) =>
    makeCanvasTexture(scene, key, 16, 16, (c) => {
      c.fillStyle = base; c.fillRect(0, 0, 16, 16);
      c.fillStyle = light; c.fillRect(0, 0, 16, 2); c.fillRect(0, 0, 2, 16);
      c.fillStyle = dark; c.fillRect(0, 14, 16, 2); c.fillRect(14, 0, 2, 16);
      detail?.(c);
      c.fillStyle = 'rgba(43,27,61,0.55)'; c.fillRect(0, 15, 16, 1); c.fillRect(15, 0, 1, 16);
    });
  tile('block-S', '#f4f8ff', '#ffffff', '#c9d6ea', (c) => { c.fillStyle = '#dde7f5'; c.fillRect(5, 6, 3, 2); c.fillRect(10, 10, 2, 2); });
  tile('block-I', '#8fd6f5', '#d4f0ff', '#5aaed6', (c) => {
    c.fillStyle = '#e6f8ff'; for (let i = 0; i < 5; i++) c.fillRect(4 + i, 9 - i, 1, 1);
    c.fillStyle = '#ffffff'; c.fillRect(4, 4, 2, 2);
  });
  tile('block-P', '#2f9a52', '#4fbf6b', '#1f6b3a', (c) => {
    c.fillStyle = '#1f6b3a'; for (const [x, y] of [[4, 4], [9, 6], [5, 10], [11, 11], [12, 3]]) { c.fillRect(x, y, 1, 2); c.fillRect(x + 1, y + 1, 1, 1); }
  });
  tile('block-W', '#8a5a3b', '#a8714c', '#6b4329', (c) => {
    c.fillStyle = '#6b4329'; c.fillRect(2, 5, 12, 1); c.fillRect(2, 10, 12, 1);
    c.fillStyle = '#7a4d31'; c.fillRect(6, 2, 1, 3); c.fillRect(10, 6, 1, 4); c.fillRect(4, 11, 1, 3);
  });
  tile('block-R', '#e23b3b', '#ff6a5c', '#a8253a', (c) => {
    // a wrapped present: gold ribbon cross
    c.fillStyle = '#f2c14e'; c.fillRect(7, 2, 2, 12); c.fillRect(2, 7, 12, 2);
  });
  tile('block-G', '#f2c14e', '#ffe79a', '#c8932a', (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(7, 4, 2, 8); c.fillRect(4, 7, 8, 2);
    c.fillStyle = '#fff6d6'; c.fillRect(6, 6, 4, 4);
  });
  makeCanvasTexture(scene, 'tick', 10, 9, (c) => {
    c.fillStyle = '#ffffff';
    for (const [x, y] of [[0, 4], [1, 5], [2, 6], [3, 7], [4, 6], [5, 5], [6, 4], [7, 3], [8, 2], [9, 1]]) c.fillRect(x, y - 1, 2, 3);
    c.fillStyle = '#2f9a52';
    for (const [x, y] of [[1, 4], [2, 5], [3, 6], [4, 5], [5, 4], [6, 3], [7, 2], [8, 1]]) c.fillRect(x, y, 1, 1);
  });
  makeCanvasTexture(scene, 'cross', 12, 12, (c) => {
    for (let i = 0; i < 12; i++) {
      c.fillStyle = '#ffffff'; c.fillRect(i, i - 1, 2, 3); c.fillRect(11 - i, i - 1, 2, 3);
    }
    c.fillStyle = '#d23b3b';
    for (let i = 1; i < 11; i++) { c.fillRect(i, i, 1, 1); c.fillRect(11 - i, i, 1, 1); }
  });
  makeCanvasTexture(scene, 'eraser', 16, 12, (c) => {
    c.fillStyle = '#ff8fb0'; c.fillRect(1, 2, 9, 8);
    c.fillStyle = '#5ab3e8'; c.fillRect(10, 2, 5, 8);
    c.fillStyle = '#ffffff'; c.fillRect(2, 3, 6, 1);
    c.fillStyle = 'rgba(43,27,61,0.7)'; c.fillRect(1, 10, 14, 1); c.fillRect(15, 2, 1, 9);
  });
}
