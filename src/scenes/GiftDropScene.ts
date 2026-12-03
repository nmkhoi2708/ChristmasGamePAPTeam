import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { CHIANH_KEY, CHIANH_PORTRAIT } from '../gfx/chianh';
import { CHIANH_STORY } from '../story/chianh';
import { sfx } from '../audio/sfx';
import { drawPixels, makeCanvasTexture, outlineCanvas } from '../gfx/pixels';
import { BALLOON_R, GIFT_R, ICICLE_H, RopeSim } from '../game/ropeSim';
import { ROPE_LEVELS as EASY_ROOMS, ROPE_LEVELS_HARD } from '../game/ropeLevels';
import { FONT, SCENES, TITLE_FONT, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'gift-drop';
/** The rooms being played and where their snowflakes are saved: level 2 (game/levels.ts) swaps in the hard rooms. */
let ROPE_LEVELS = EASY_ROOMS;
let PROGRESS_KEY = 'gift-drop:levels';
const STEP_MS = 1000 / 60;
const PX = 3; // art scale
const CHI_X = 70; // Chi Anh stands bottom-left, watching

/** Best snowflakes per level, -1 = not cleared yet. */
function loadProgress(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '[]') as number[];
    return ROPE_LEVELS.map((_, i) => (typeof v[i] === 'number' ? v[i] : -1));
  } catch {
    return ROPE_LEVELS.map(() => -1);
  }
}
function saveProgress(p: number[]): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* storage blocked: progress lasts for this session only */
  }
}
const total = (p: number[]) => p.reduce((s, n) => s + Math.max(0, n), 0);
export function rankFor(flakes: number) {
  return [...CHIANH_STORY.ranks].reverse().find((r) => flakes >= r.min)!;
}
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/**
 * Gift Drop (Chi Anh, T dorm): presents hang on candy-cane ropes. Swipe to cut them so the gift
 * swings / falls into Chi Anh's stocking, collecting snowflakes. 3 levels, 3 snowflakes each.
 */
export class GiftDropScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private progress: number[] = [];
  private level = 0;
  private sim!: RopeSim;
  private phase: 'menu' | 'play' | 'over' = 'menu';
  private acc = 0;
  private ropes!: Phaser.GameObjects.Graphics;
  private trailG!: Phaser.GameObjects.Graphics;
  private trail: { x: number; y: number; t: number }[] = [];
  private bits: { seg: [number, number, number, number]; t: number }[] = [];
  private gift!: Phaser.GameObjects.Image;
  private flakes: Phaser.GameObjects.Image[] = [];
  private flakeIcons: Phaser.GameObjects.Image[] = [];
  private balloons: Phaser.GameObjects.Image[] = [];
  private hooks: Phaser.GameObjects.Container[] = [];
  private stocking!: Phaser.GameObjects.Image;
  private chi!: Phaser.GameObjects.Sprite;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private layer!: Phaser.GameObjects.Container; // everything that belongs to the current level
  private overlay: Phaser.GameObjects.Container | null = null;
  /** What Enter does right now (next level from the menu / win panel). */
  private onEnter: (() => void) | null = null;

  constructor() {
    super(SCENES.giftDrop);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    ROPE_LEVELS = this.lv2 ? ROPE_LEVELS_HARD : EASY_ROOMS;
    PROGRESS_KEY = this.lv2 ? 'gift-drop:levels2' : 'gift-drop:levels';
    this.progress = loadProgress();
    this.phase = 'menu';
    makeTextures(this);
    this.drawRoom();

    this.add.image(CHI_X, 540, 'shadow').setScale(3).setDepth(4).setY(536);
    this.chi = this.add.sprite(CHI_X, 538, CHIANH_KEY, 0).setOrigin(0.5, 1).setScale(3.6).setDepth(5);
    const bubbleBg = this.add.rectangle(0, 0, 200, 36, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(0, 0, 0, 0, 16, 0, 0, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
    this.bubble = this.add.container(CHI_X - 20, 390, [bubbleBg, tail, this.bubbleText]).setDepth(72).setAlpha(0);

    this.ropes = this.add.graphics().setDepth(20);
    this.trailG = this.add.graphics().setDepth(60);
    this.layer = this.add.container(0, 0).setDepth(10);

    const kb = this.input.keyboard!;
    kb.on('keydown-ESC', () => (this.phase === 'menu' ? this.backToHub() : this.showMenu()));
    kb.on('keydown-R', () => { if (this.phase !== 'menu') this.startLevel(this.level); });
    kb.on('keydown', (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (this.phase === 'menu' && n >= 1 && n <= ROPE_LEVELS.length && this.unlocked(n - 1)) this.startLevel(n - 1);
    });
    kb.on('keydown-ENTER', () => this.onEnter?.());

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.phase !== 'play') return;
      if (this.sim.pop(p.x, p.y)) return;
      this.trail = [{ x: p.x, y: p.y, t: this.time.now }];
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.phase !== 'play' || !p.isDown || !this.trail.length) return;
      const last = this.trail[this.trail.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) < 3) return;
      this.sim.cut(last.x, last.y, p.x, p.y);
      this.trail.push({ x: p.x, y: p.y, t: this.time.now });
    });
    this.input.on('pointerup', () => { this.trail = []; });

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.showMenu();
  }

  // ---- level flow ----------------------------------------------------------------------
  private unlocked(i: number): boolean {
    return i === 0 || this.progress[i - 1] >= 0;
  }
  private nextLevel(): number {
    const i = this.progress.findIndex((n) => n < 3);
    return i < 0 ? 0 : this.unlocked(i) ? i : 0;
  }

  private startLevel(i: number): void {
    this.closeOverlay();
    this.level = i;
    const lv = ROPE_LEVELS[i];
    this.sim = new RopeSim(lv);
    this.acc = 0;
    this.trail = [];
    this.bits = [];
    this.phase = 'play';
    this.layer.removeAll(true);
    this.chi.setFrame(0);
    const { width } = this.scale;
    const L = this.layer;

    // stocking on its nail
    const s = lv.stocking;
    L.add(this.add.line(0, 0, s.x, s.y - 34, s.x, s.y - 14, 0x6b3a22).setOrigin(0).setLineWidth(2));
    L.add(this.add.image(s.x, s.y - 36, 'gd-nail').setScale(PX));
    this.stocking = this.add.image(s.x - 3, s.y - 18, 'gd-stocking').setOrigin(0.5, 0).setScale(PX);
    L.add(this.stocking);
    this.tweens.add({ targets: this.stocking, angle: { from: -3, to: 3 }, yoyo: true, repeat: -1, duration: 1400, ease: 'Sine.easeInOut' });

    // icicles, pillows, hooks, balloons, flakes
    const ice = this.add.graphics();
    for (const ic of lv.icicles ?? []) {
      for (let x = ic.x; x < ic.x + ic.w - 6; x += 16) {
        const h = ICICLE_H - ((x / 16) % 3) * 4;
        const tip = ic.up ? ic.y - h : ic.y + h;
        ice.fillStyle(0xbfe6ff).fillTriangle(x, ic.y, x + 16, ic.y, x + 8, tip);
        ice.fillStyle(0xffffff).fillTriangle(x + 3, ic.y, x + 7, ic.y, x + 7, ic.up ? ic.y - h * 0.7 : ic.y + h * 0.7);
        ice.lineStyle(2, 0x2b1b3d).strokeTriangle(x, ic.y, x + 16, ic.y, x + 8, tip);
      }
    }
    L.add(ice);
    for (const pl of lv.pillows ?? []) {
      const g = this.add.graphics({ x: pl.x, y: pl.y }).setRotation((pl.angle * Math.PI) / 180);
      g.fillStyle(0x2b1b3d).fillRoundedRect(-pl.w / 2 - 2, -12, pl.w + 4, 24, 11);
      g.fillStyle(0xf4f4fb).fillRoundedRect(-pl.w / 2, -10, pl.w, 20, 9);
      g.fillStyle(0xd23b3b);
      for (let x = -pl.w / 2 + 14; x < pl.w / 2 - 10; x += 22) g.fillRect(x, -10, 8, 20);
      g.fillStyle(0xffffff, 0.8).fillRect(-pl.w / 2 + 8, -7, pl.w - 16, 3);
      L.add(g);
    }
    this.hooks = (lv.hooks ?? []).map((h) => {
      const ring = this.add.circle(0, 0, h.r).setStrokeStyle(2, 0x2fa35a, 0.7).setFillStyle(0x2fa35a, 0.08);
      const icon = this.add.image(0, 0, 'gd-holly').setScale(PX + 1);
      const c = this.add.container(h.x, h.y, [ring, icon]);
      this.tweens.add({ targets: ring, scale: { from: 0.96, to: 1.03 }, yoyo: true, repeat: -1, duration: 700 });
      L.add(c);
      return c;
    });
    this.balloons = (lv.balloons ?? []).map((b) => {
      const img = this.add.image(b.x, b.y, 'gd-balloon').setScale(PX + 1).setDepth(25);
      L.add(img);
      return img;
    });
    this.flakes = lv.flakes.map((f) => {
      const img = this.add.image(f.x, f.y, 'gd-flake').setScale(PX);
      this.tweens.add({ targets: img, angle: 360, repeat: -1, duration: 4000 });
      this.tweens.add({ targets: img, scale: PX * 1.12, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.easeInOut' });
      L.add(img);
      return img;
    });
    // rope anchors (gold pins)
    for (const r of lv.ropes) L.add(this.add.image(r.x, r.y, 'gd-pin').setScale(PX));
    this.gift = this.add.image(lv.gift.x, lv.gift.y, 'gd-gift').setScale(PX);
    L.add(this.gift);
    this.layer.sort('depth');
    this.layer.bringToTop(this.gift);
    this.balloons.forEach((b) => this.layer.bringToTop(b));

    // HUD
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    L.add(this.add.text(14, 54, `${i + 1}. ${lv.name.toUpperCase()}`, hud).setShadow(2, 2, C.night, 0, true, true));
    this.flakeIcons = lv.flakes.map((_, k) => this.add.image(28 + k * 40, 36, 'gd-flake').setScale(PX).setAlpha(0.25).setTint(0x8aa0b8));
    L.add(this.flakeIcons);
    L.add(this.add.text(14, 78, 'Swipe to cut · R restart · Esc levels', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' })
      .setShadow(1, 1, C.night, 0, true, true));
    if (lv.hint && this.progress[i] < 0) {
      const t = this.add.text(width / 2 + 60, 110, lv.hint, { fontFamily: FONT, fontSize: '18px', color: '#f2c14e', fontStyle: 'bold' })
        .setOrigin(0.5, 0).setShadow(2, 2, C.night, 0, true, true);
      L.add(t);
      this.tweens.add({ targets: t, alpha: 0, delay: 5000, duration: 600 });
    }
    this.say(pick(CHIANH_STORY.start), 1400);
  }

  update(_t: number, dtMs: number): void {
    const now = this.time.now;
    if (this.phase === 'play' || this.phase === 'over') {
      if (this.phase === 'play') {
        this.acc += Math.min(dtMs, 100);
        let n = 0;
        while (this.acc >= STEP_MS && n++ < 5) {
          this.sim.step();
          this.acc -= STEP_MS;
        }
        this.handleEvents();
      }
      this.render(now);
    }
    // swipe trail: a short glowing streak that fades in 150 ms
    this.trail = this.trail.filter((p) => now - p.t < 150);
    this.trailG.clear();
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1], b = this.trail[i];
      const k = 1 - (now - b.t) / 150;
      this.trailG.lineStyle(7 * k + 1, 0xbfe6ff, 0.5 * k).lineBetween(a.x, a.y, b.x, b.y);
      this.trailG.lineStyle(3 * k + 1, 0xffffff, k).lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  private render(now: number): void {
    const sim = this.sim;
    const g = sim.gift;
    this.gift.setPosition(g.x, g.y).setRotation(Phaser.Math.Clamp((g.x - g.px) * 0.05, -0.5, 0.5));
    this.balloons.forEach((b, i) => {
      if (sim.balloonState[i] === 'popped') return b.setVisible(false);
      const p = sim.balloonPos(i);
      b.setPosition(p.x, p.y + Math.sin(now / 300 + i) * 2);
    });

    // candy-cane ropes: alternating red / white links with a dark edge
    const r = this.ropes.clear();
    for (const l of sim.links) {
      const a = sim.pts[l.a], b = sim.pts[l.b];
      r.lineStyle(7, 0x2b1b3d).lineBetween(a.x, a.y, b.x, b.y);
    }
    for (const l of sim.links) {
      const a = sim.pts[l.a], b = sim.pts[l.b];
      r.lineStyle(4, l.k % 2 ? 0xffffff : 0xd23b3b).lineBetween(a.x, a.y, b.x, b.y);
    }
    // balloon string
    const hb = sim.heldBalloon;
    if (hb >= 0) {
      const p = sim.balloonPos(hb);
      r.lineStyle(2, 0xffffff).lineBetween(g.x, g.y - GIFT_R + 2, p.x, p.y + BALLOON_R - 6);
    }
    // cut pieces fall away and fade
    for (const seg of sim.cutBits.splice(0)) this.bits.push({ seg, t: now });
    this.bits = this.bits.filter((b) => now - b.t < 450);
    for (const b of this.bits) {
      const k = (now - b.t) / 450, drop = k * k * 80;
      const [x1, y1, x2, y2] = b.seg;
      r.lineStyle(4, 0xd23b3b, 1 - k).lineBetween(x1, y1 + drop, x2, y2 + drop);
    }
  }

  private handleEvents(): void {
    for (const e of this.sim.events.splice(0)) {
      switch (e.type) {
        case 'cut': sfx.choco(); break;
        case 'flake': {
          const f = this.flakes[e.i];
          this.tweens.killTweensOf(f);
          this.tweens.add({ targets: f, y: f.y - 40, alpha: 0, scale: PX * 1.8, duration: 350, onComplete: () => f.setVisible(false) });
          const icon = this.flakeIcons[this.sim.flakeCount - 1];
          icon?.setAlpha(1).clearTint().setScale(PX * 1.6);
          if (icon) this.tweens.add({ targets: icon, scale: PX, duration: 250, ease: 'Back.easeOut' });
          sfx.combo(this.sim.flakeCount * 2);
          if (this.sim.flakeCount < 3) this.say(pick(CHIANH_STORY.flake), 800);
          break;
        }
        case 'hook':
          sfx.good();
          this.hooks[e.i].getAt<Phaser.GameObjects.Arc>(0).setVisible(false);
          this.say(CHIANH_STORY.hook, 1000);
          break;
        case 'balloon': sfx.chirp(0.7); this.say(CHIANH_STORY.balloon, 1000); break;
        case 'pop': {
          sfx.shutter();
          const b = this.balloons[e.i];
          const burst = this.add.particles(b.x, b.y, 'snowflake', { tint: 0xd23b3b, speed: { min: 80, max: 200 }, lifespan: 300, quantity: 12, emitting: false });
          burst.explode(12);
          this.time.delayedCall(400, () => burst.destroy());
          break;
        }
        case 'bounce': sfx.dashJump(); break;
        case 'win': this.win(); break;
        case 'lose': this.lose(e.why); break;
      }
    }
  }

  private win(): void {
    this.phase = 'over';
    const flakes = this.sim.flakeCount;
    const s = ROPE_LEVELS[this.level].stocking;
    // gift pops into the stocking
    this.tweens.add({ targets: this.gift, x: s.x, y: s.y + 10, scale: PX * 0.6, alpha: 0, duration: 220 });
    this.tweens.add({ targets: this.stocking, scaleY: PX * 1.15, scaleX: PX * 0.92, yoyo: true, duration: 120, delay: 200 });
    sfx.fanfare();
    this.say(pick(CHIANH_STORY.win), 1600);
    this.cheer();
    const isLevelBest = flakes > this.progress[this.level];
    if (isLevelBest) this.progress[this.level] = flakes;
    saveProgress(this.progress);
    saveBest(GAME_ID, total(this.progress));
    // a new snowflake total can unlock Chi Anh's polaroid: tear its pack open before the level card
    openPackIfEarned(this, () => this.showWin(flakes, isLevelBest), 1100);
  }

  private lose(why: 'fell' | 'icicle'): void {
    this.phase = 'over';
    sfx.wrong();
    this.cameras.main.shake(180, 0.006);
    this.say(pick(why === 'icicle' ? CHIANH_STORY.icicle : CHIANH_STORY.fell), 1200);
    if (why === 'icicle') this.gift.setTint(0x8aa0b8);
    this.time.delayedCall(1300, () => { if (this.phase === 'over' && !this.overlay) this.startLevel(this.level); });
  }

  private cheer(): void {
    [1, 2, 1, 2, 1, 2, 0].forEach((f, i) => this.time.delayedCall(i * 160, () => this.chi.setFrame(f)));
  }

  // ---- overlays ------------------------------------------------------------------------
  private closeOverlay(): void {
    this.onEnter = null;
    this.overlay?.destroy();
    this.overlay = null;
  }

  private panel(pw: number, ph: number): { o: Phaser.GameObjects.Container; x0: number; y0: number } {
    this.closeOverlay();
    const { width, height } = this.scale;
    const x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
    const o = this.add.container(0, 0).setDepth(90);
    o.add(this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0));
    o.add(this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e));
    this.overlay = o;
    return { o, x0, y0 };
  }

  private button(o: Phaser.GameObjects.Container, x: number, y: number, w: number, label: string, color: number, onClick: () => void): void {
    const r = this.add.rectangle(x, y, w, 40, color).setOrigin(0).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
    r.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); onClick(); });
    o.add([r, this.add.text(x + w / 2, y + 20, label, { fontFamily: FONT, fontSize: '18px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)]);
  }

  private showMenu(): void {
    this.phase = 'menu';
    this.layer.removeAll(true);
    this.ropes.clear();
    this.chi.setFrame(0);
    const pw = 660, ph = 360;
    const { o, x0, y0 } = this.panel(pw, ph);
    const tot = total(this.progress);
    const rank = rankFor(tot);
    o.add(this.add.text(x0 + 24, y0 + 22, 'GIFT DROP', { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' }));
    o.add(this.add.text(x0 + pw - 24, y0 + 26, `${tot}/9`, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(1, 0));
    o.add(this.add.image(x0 + pw - 122, y0 + 34, 'gd-flake').setScale(2));
    o.add(this.add.text(x0 + 24, y0 + 60, `Rank: ${rank.title}`, { fontFamily: FONT, fontSize: '20px', color: '#9be37a', fontStyle: 'bold' }));

    ROPE_LEVELS.forEach((lv, i) => {
      const cx = x0 + 30 + i * 204, cy = y0 + 104, cw = 186, ch = 150;
      const open = this.unlocked(i);
      const card = this.add.rectangle(cx, cy, cw, ch, open ? 0x1e3a66 : 0x2a2c3a).setOrigin(0).setStrokeStyle(2, open ? 0xffffff : 0x55586a);
      o.add(card);
      o.add(this.add.text(cx + cw / 2, cy + 16, String(i + 1), { fontFamily: TITLE_FONT, fontSize: '32px', color: open ? '#ffffff' : '#55586a' }).setOrigin(0.5, 0));
      o.add(this.add.text(cx + cw / 2, cy + 62, open ? lv.name : 'Locked', { fontFamily: FONT, fontSize: '18px', color: open ? '#dbe9f7' : '#77798a', fontStyle: 'bold' }).setOrigin(0.5, 0));
      const got = this.progress[i];
      for (let k = 0; k < 3; k++) {
        const f = this.add.image(cx + cw / 2 + (k - 1) * 40, cy + 116, 'gd-flake').setScale(PX);
        if (k >= Math.max(0, got)) f.setAlpha(0.25).setTint(0x8aa0b8);
        o.add(f);
      }
      if (open) {
        card.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
          e.stopPropagation();
          this.startLevel(i);
        });
      }
    });
    o.add(this.add.text(x0 + 24, y0 + ph - 74, `${CHIANH_STORY.name}: "${rank.line}"`, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', wordWrap: { width: pw - 48 } }));
    this.onEnter = () => this.startLevel(this.nextLevel());
    o.add(this.add.text(x0 + 24, y0 + ph - 34, 'Click a level or press 1-3 · Enter: next · Esc: back to campus', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', fontStyle: 'bold' }));
  }

  private showWin(flakes: number, isLevelBest: boolean): void {
    const last = this.level === ROPE_LEVELS.length - 1;
    const pw = 560, ph = last ? 330 : 280;
    const { o, x0, y0 } = this.panel(pw, ph);
    const lv = ROPE_LEVELS[this.level];
    o.add(this.add.text(x0 + pw / 2, y0 + 22, 'IN THE STOCKING!', { fontFamily: TITLE_FONT, fontSize: '24px', color: '#f2c14e' }).setOrigin(0.5, 0));
    o.add(this.add.text(x0 + pw / 2, y0 + 62, `${this.level + 1}. ${lv.name}${isLevelBest && this.progress[this.level] > 0 ? '   NEW BEST!' : ''}`, { fontFamily: FONT, fontSize: '18px', color: '#dbe9f7', fontStyle: 'bold' }).setOrigin(0.5, 0));
    for (let k = 0; k < 3; k++) {
      const f = this.add.image(x0 + pw / 2 + (k - 1) * 70, y0 + 130, 'gd-flake').setScale(0);
      o.add(f);
      const got = k < flakes;
      if (!got) f.setTint(0x8aa0b8).setAlpha(0.3);
      this.tweens.add({ targets: f, scale: PX * 1.8, duration: 260, delay: 200 + k * 220, ease: 'Back.easeOut', onStart: () => got && sfx.combo(k * 3) });
    }
    let y = y0 + 176;
    if (last) {
      const tot = total(this.progress), rank = rankFor(tot);
      o.add(this.add.text(x0 + pw / 2, y, `Total ${tot}/9 · ${rank.title}`, { fontFamily: FONT, fontSize: '22px', color: '#9be37a', fontStyle: 'bold' }).setOrigin(0.5, 0));
      o.add(this.add.image(x0 + 44, y + 54, CHIANH_PORTRAIT).setScale(2));
      o.add(this.add.text(x0 + 76, y + 40, `"${rank.line}"`, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', wordWrap: { width: pw - 100 } }));
      y += 90;
    } else y += 10;
    const bw = 160, gap = 16, bx = x0 + (pw - bw * 3 - gap * 2) / 2;
    this.button(o, bx, y, bw, '[R] Retry', 0x9e2a2a, () => this.startLevel(this.level));
    this.button(o, bx + bw + gap, y, bw, '[Esc] Levels', 0x1e3a66, () => this.showMenu());
    if (!last) this.button(o, bx + (bw + gap) * 2, y, bw, '[Enter] Next', 0x2f8f4e, () => this.startLevel(this.level + 1));
    else this.button(o, bx + (bw + gap) * 2, y, bw, '[Enter] Campus', 0x2f8f4e, () => this.backToHub());
    this.onEnter = () => (last ? this.backToHub() : this.startLevel(this.level + 1));
  }

  private backToHub(): void {
    this.phase = 'over';
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    const w = Math.max(100, this.bubbleText.width + 24), h = this.bubbleText.height + 14;
    bg.setSize(w, h).setOrigin(0, 0.5);
    this.bubbleText.setX(w / 2);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setPosition(18, h / 2 - 2);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** Chi Anh's room in the T dorm at night: warm wall, a big snowy window, fairy lights, wooden floor. */
  private drawRoom(): void {
    this.add.image(0, 0, 'gd-room').setOrigin(0).setScale(4).setDepth(0);
    // fairy lights twinkling along the top
    const cols = [0xf2c14e, 0xd23b3b, 0x2fa35a, 0x6fb7e8];
    for (let i = 0; i < 24; i++) {
      const x = 20 + i * 40, y = 10 + Math.sin(i * 0.9) * 4 + 6;
      const b = this.add.circle(x, y, 4, cols[i % 4]).setDepth(1);
      this.tweens.add({ targets: b, alpha: 0.35, yoyo: true, repeat: -1, duration: 500 + (i % 5) * 120, delay: i * 70 });
    }
    // snow falling behind the window
    this.add.particles(0, 70, 'snowflake', {
      x: { min: 560, max: 900 }, lifespan: 4200, speedY: { min: 30, max: 55 }, speedX: { min: -8, max: 8 },
      scale: { min: 1, max: 2 }, alpha: { min: 0.5, max: 0.9 }, frequency: 120,
    }).setDepth(0.5).setMask(this.add.graphics().setVisible(false).fillRect(584, 76, 296, 236).createGeometryMask());
  }
}

// ---- pixel art -------------------------------------------------------------------------
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('gd-gift')) return;
  const art = (key: string, rows: string[], pal: Record<string, string>) => {
    const w = rows[0].length + 2, h = rows.length + 2;
    makeCanvasTexture(scene, key, w, h, (ctx) => {
      drawPixels(ctx, rows, pal, 1, 1);
      outlineCanvas(ctx, w, h);
    });
  };
  art('gd-gift', [
    '....yy..yy....',
    '...y.yyyy.y...',
    '....yyyyyy....',
    'rrrrrryyrrrrrr',
    'lllllyyyylllll',
    'rrrrrryyrrrrrr',
    'rrrrrryyrrrrrr',
    'yyyyyyyyyyyyyy',
    'rrrrrryyrrrrdd',
    'rrrrrryyrrrrdd',
    'rrrrrryyrrrrdd',
    'ddddddyydddddd',
  ], { r: '#e23b3b', l: '#ff6a5c', d: '#a8253a', y: '#f2c14e' });
  art('gd-stocking', [
    'wwwwwwwwwwww',
    'wwwwwwwwwwww',
    'ssssssssssss',
    '.rrrrrrrrrr.',
    '.rrwrrrrwrr.',
    '.rrrrrrrrrd.',
    '.rrrrwrrrrd.',
    '.rrrrrrrrrd.',
    '.rrwrrrrrrd.',
    '.rrrrrrrrrd.',
    '.rrrrrrrrrrrrr..',
    '.rrrrrrrrrrrrrr.',
    '.grrrrrrrrrrrrgg',
    '..ggrrrrrrrrrggg',
    '...gggggggggggg.',
  ].map((r) => r.padEnd(16, '.')), { w: '#ffffff', s: '#cdd9ee', r: '#d23b3b', d: '#a8253a', g: '#2fa35a' });
  art('gd-flake', [
    '....w....',
    '.w..w..w.',
    '..w.w.w..',
    '...www...',
    'wwwwbwwww',
    '...www...',
    '..w.w.w..',
    '.w..w..w.',
    '....w....',
  ], { w: '#ffffff', b: '#6fb7e8' });
  art('gd-balloon', [
    '..gggggg..',
    '.gGGggggg.',
    'gGGgggggdg',
    'gGgggggggd',
    'ggggggggdd',
    'ggggggggdd',
    '.ggggggdd.',
    '..ggggdd..',
    '...gddd...',
    '....dd....',
    '....y.....',
  ], { g: '#2fa35a', G: '#7fd99a', d: '#1f7a43', y: '#f2c14e' });
  art('gd-holly', [
    '.gg...gg.',
    'gGgg.ggGg',
    '.gggrggg.',
    '..grrrg..',
    '.gggrggg.',
    'gGgg.ggGg',
    '.gg...gg.',
  ], { g: '#1f7a43', G: '#2fa35a', r: '#e23b3b' });
  art('gd-pin', ['.yy.', 'yYyy', 'yyyd', '.dd.'], { y: '#f2c14e', Y: '#fff3b0', d: '#b8862a' });
  art('gd-nail', ['bb', 'bd'], { b: '#8a919c', d: '#4a4f5a' });

  // the room backdrop at 1/4 scale (240x135)
  makeCanvasTexture(scene, 'gd-room', 240, 135, (ctx) => {
    const f = (c: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    f('#3b2f52', 0, 0, 240, 135);
    // wallpaper stripes
    for (let x = 0; x < 240; x += 8) f('#433659', x, 0, 4, 112);
    // window (night, snow)
    f('#2b1b3d', 144, 17, 78, 63);
    f('#1c2a4a', 146, 19, 74, 59);
    f('#24365e', 146, 19, 74, 20);
    f('#e8ecf4', 146, 70, 74, 8); // snow on the sill outside
    f('#2b1b3d', 182, 19, 2, 59); f('#2b1b3d', 146, 47, 74, 2);
    f('#d8c3a0', 140, 80, 86, 4); f('#a8865c', 140, 83, 86, 2);
    // a tiny T dorm block + moon through the window
    f('#f4f0d8', 206, 24, 6, 6);
    f('#384a72', 150, 54, 26, 16); for (let i = 0; i < 4; i++) f('#f2c14e', 153 + i * 6, 58, 2, 2);
    // shelf with a little tree + mug (right)
    f('#6b3a22', 10, 74, 40, 3);
    f('#2fa35a', 22, 60, 8, 14); f('#1f7a43', 26, 60, 4, 14); f('#f2c14e', 25, 57, 2, 3);
    f('#e8ecf4', 38, 68, 6, 6); f('#d23b3b', 38, 70, 6, 1);
    // floor
    f('#6b4a36', 0, 112, 240, 23);
    for (let y = 112; y < 135; y += 5) f('#5a3c2c', 0, y, 240, 1);
    for (let i = 0; i < 12; i++) f('#5a3c2c', (i * 37) % 240, 112 + (i % 4) * 5, 1, 5);
    f('#2b1b3d', 0, 110, 240, 2);
    // rug
    f('#9e2a2a', 60, 120, 120, 12); f('#c94a3a', 64, 122, 112, 8);
  });
}
